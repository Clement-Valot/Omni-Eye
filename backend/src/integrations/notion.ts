// backend/src/integrations/notion.ts
//
// Listes à cocher d'une page Notion (travaux et achats de l'appartement), lues
// en direct : Notion reste le seul endroit où elles se modifient.
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector } from './types'

const SOURCE = 'Notion'
const BASE_URL = 'https://api.notion.com/v1'
const VERSION = '2026-03-11'
const MAX_CALLS = 40 // un Worker gratuit s'arrête à 50 appels par requête
const PARALLEL = 3 // débit moyen toléré par Notion

// L'identifiant est la fin de l'adresse : « …/Titre-0123…cdef?pvs=4 ».
export function pageIdOf(address: string): string | null {
  const path = address.trim().split(/[?#]/)[0].replaceAll('-', '')
  return /([0-9a-f]{32})$/i.exec(path)?.[1]?.toLowerCase() ?? null
}

const CredentialsSchema = z
  .object({
    token: z.string().trim().regex(/^[\w-]{20,}$/, "Jeton d'accès attendu"),
    page: z.string().refine((value) => pageIdOf(value) !== null, 'Adresse de page Notion attendue'),
  })
  .strict()
type Credentials = z.infer<typeof CredentialsSchema>

const RichTextSchema = z.array(z.object({ plain_text: z.string(), href: z.string().nullish() }))
const BlockSchema = z.object({ id: z.string(), type: z.string(), has_children: z.boolean() }).passthrough()
const ChildrenSchema = z.object({ results: z.array(BlockSchema), next_cursor: z.string().nullish() })
const PageSchema = z.object({ properties: z.record(z.object({ type: z.string(), title: RichTextSchema.optional() }).passthrough()) })
const ContentSchema = z.object({ rich_text: RichTextSchema, checked: z.boolean().optional() })

type Block = z.infer<typeof BlockSchema>
type RichText = z.infer<typeof RichTextSchema>

export interface TodoItem {
  id: string
  texte: string
  liens: string[]
  fait: boolean
  enfants: TodoItem[]
}

const LISTS = new Set(['to_do', 'bulleted_list_item', 'numbered_list_item', 'toggle'])
// Mise en page sans texte : seul son contenu compte.
const CONTAINERS = new Set(['column_list', 'column', 'synced_block'])

const isWebUrl = (value: string): boolean => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol)

// « Évier : https://… » → texte « Évier », lien à part : une adresse de deux
// cents caractères est illisible dans une liste.
export function readText(richText: RichText): { texte: string; liens: string[] } {
  const liens = new Set<string>()
  const text = richText
    .map(({ plain_text, href }) => {
      if (href && isWebUrl(href)) liens.add(href)
      return plain_text.replace(/https?:\/\/\S+/g, (url) => {
        if (!(href && isWebUrl(href)) && isWebUrl(url)) liens.add(url)
        return ''
      })
    })
    .join('')
  return { texte: text.replace(/\s+/g, ' ').replace(/\s*[:→]?\s*$/, '').trim(), liens: [...liens] }
}

async function get<T>(credentials: Credentials, path: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>): Promise<T> {
  const res = await externalFetch(`${BASE_URL}${path}`, {
    source: SOURCE,
    headers: { Authorization: `Bearer ${credentials.token}`, 'Notion-Version': VERSION },
    acceptStatus: [404],
  })
  if (res.status === 404) {
    await res.body?.cancel()
    throw appError("Notion ne trouve pas cette page : ouvre-la, menu « ••• », « Connexions », et ajoute ta connexion Omni Eye", 422)
  }
  const parsed = schema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function pageTitle(credentials: Credentials): Promise<string> {
  const { properties } = await get(credentials, `/pages/${pageIdOf(credentials.page)}`, PageSchema)
  const title = Object.values(properties).find(({ type }) => type === 'title')?.title ?? []
  return title.map(({ plain_text }) => plain_text).join('').trim() || 'Page Notion'
}

export async function readTodo(raw: unknown): Promise<TodoItem[]> {
  const credentials = CredentialsSchema.parse(raw)
  let calls = 0

  async function childrenOf(id: string): Promise<Block[]> {
    const blocks: Block[] = []
    let cursor: string | null | undefined
    do {
      calls += 1
      if (calls > MAX_CALLS) throw appError('Cette page Notion a trop de listes imbriquées pour être lue', 422)
      const query = new URLSearchParams({ page_size: '100', ...(cursor && { start_cursor: cursor }) })
      const page = await get(credentials, `/blocks/${id}/children?${query}`, ChildrenSchema)
      blocks.push(...page.results)
      cursor = page.next_cursor
    } while (cursor)
    return blocks
  }

  const root = pageIdOf(credentials.page)!
  const children = new Map([[root, await childrenOf(root)]])
  // Niveau par niveau, quelques appels à la fois.
  let level = children.get(root)!
  while (level.length > 0) {
    const parents = level.filter(({ type, has_children }) => has_children && (LISTS.has(type) || CONTAINERS.has(type)))
    level = []
    for (let i = 0; i < parents.length; i += PARALLEL) {
      const batch = parents.slice(i, i + PARALLEL)
      const found = await Promise.all(batch.map(({ id }) => childrenOf(id)))
      batch.forEach(({ id }, index) => children.set(id, found[index]))
      level.push(...found.flat())
    }
  }

  const build = (id: string): TodoItem[] =>
    (children.get(id) ?? []).flatMap((block) => {
      if (CONTAINERS.has(block.type)) return build(block.id)
      if (!LISTS.has(block.type)) return []
      const content = ContentSchema.safeParse(block[block.type])
      if (!content.success) throw unexpectedResponse(SOURCE)
      const { texte, liens } = readText(content.data.rich_text)
      const enfants = build(block.id)
      return texte || liens.length > 0 || enfants.length > 0
        ? [{ id: block.id, texte, liens, fait: content.data.checked ?? false, enfants }]
        : []
    })
  return build(root)
}

export const notionConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,
  verify: pageTitle,
  // Relue à l'affichage : la synchro ne fait que vérifier l'accès.
  async sync({ credentials }) {
    await pageTitle(credentials)
    return { entries: [] }
  },
}
