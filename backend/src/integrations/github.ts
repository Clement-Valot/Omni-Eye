// backend/src/integrations/github.ts
//
// REST dépôt par dépôt plutôt que contributionsCollection (GraphQL) : celle-ci
// n'inclut les dépôts privés qu'avec un jeton classique, dont l'accès aux
// dépôts privés donne aussi l'écriture. Ici, un jeton à granularité fine en
// lecture seule suffit. Contrepartie : seuls les dépôts couverts par le jeton
// sont comptés, sur leur branche par défaut.
import { z } from 'zod'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector, ExternalEntry } from './types'

const SOURCE = 'GitHub'
const PAGE_SIZE = 100
// Un appel au moins par dépôt : borne le nombre de sous-requêtes du Worker.
const MAX_REPOSITORIES = 30
const MAX_COMMIT_PAGES = 5

const CredentialsSchema = z.object({ token: z.string().trim().min(1).max(500) }).strict()
type Credentials = z.infer<typeof CredentialsSchema>

const UserSchema = z.object({ login: z.string() })
const RepositoriesSchema = z.array(
  z.object({ id: z.number(), full_name: z.string(), pushed_at: z.string().nullable() }),
)
const CommitsSchema = z.array(
  z.object({ commit: z.object({ author: z.object({ date: z.string().datetime() }).nullable() }) }),
)

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

async function get<T>(token: string, path: string, params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
  const res = await externalFetch(`https://api.github.com${path}?${new URLSearchParams(params)}`, {
    source: SOURCE,
    acceptStatus: [409], // dépôt encore vide
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'omni-eye', // exigé par GitHub
    },
  })
  const parsed = schema.safeParse(res.status === 409 ? [] : await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function commitsPerDay(token: string, repository: string, author: string, since: string) {
  const days = new Map<string, number>()
  for (let page = 1; page <= MAX_COMMIT_PAGES; page += 1) {
    const commits = await get(
      token,
      `/repos/${repository}/commits`,
      { author, since: `${since}T00:00:00Z`, per_page: String(PAGE_SIZE), page: String(page) },
      CommitsSchema,
    )
    for (const { commit } of commits) {
      if (!commit.author) continue
      const day = parisDay.format(new Date(commit.author.date))
      days.set(day, (days.get(day) ?? 0) + 1)
    }
    if (commits.length < PAGE_SIZE) break
  }
  return days
}

export const githubConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify({ token }) {
    return (await get(token, '/user', {}, UserSchema)).login
  },

  async sync({ credentials: { token }, since }) {
    const { login } = await get(token, '/user', {}, UserSchema)
    const repositories = await get(
      token,
      '/user/repos',
      { sort: 'pushed', direction: 'desc', per_page: String(MAX_REPOSITORIES) },
      RepositoriesSchema,
    )

    const entries: ExternalEntry[] = []
    for (const repository of repositories) {
      if (!repository.pushed_at || repository.pushed_at.slice(0, 10) < since) continue
      const days = await commitsPerDay(token, repository.full_name, login, since)
      for (const [date, commits] of days) {
        // Premier jour de la fenêtre peut-être tronqué : ne pas écraser un
        // total complet par un total partiel.
        if (date <= since) continue
        entries.push({
          domain: 'PERSONAL_DEVELOPMENT',
          // id et non le nom : un dépôt renommé garde ses entrées.
          externalId: `commits:${repository.id}:${date}`,
          date,
          metrics: { commits },
          defaults: { activity: repository.full_name, category: 'project' },
        })
      }
    }
    return { entries }
  },
}
