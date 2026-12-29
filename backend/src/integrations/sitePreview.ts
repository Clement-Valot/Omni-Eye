// backend/src/integrations/sitePreview.ts
//
// Aperçu d'un site : l'image de partage de sa page (og:image), sinon son icône.
// Lue par le Worker et relayée : le navigateur ne contacte aucun site tiers, et
// la CSP reste fermée. Le Worker n'a pas les sessions de l'utilisateur, il ne
// voit donc que la version publique du site.
const TIMEOUT_MS = 8000
const MAX_HTML_BYTES = 512 * 1024
const MAX_IMAGE_BYTES = 3 * 1024 * 1024
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)', 'Accept-Language': 'fr,en;q=0.8' }

export interface SitePreview {
  kind: 'cover' | 'icon'
  type: string
  body: Buffer
}

interface Candidate {
  kind: SitePreview['kind']
  url: string
}

function attributes(tag: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [, name, double, single, bare] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    found.set(name.toLowerCase(), (double ?? single ?? bare ?? '').replace(/&amp;/g, '&').trim())
  }
  return found
}

const COVER_NAMES = ['og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']

// Images annoncées par la page, de la plus parlante à la plus petite.
export function imageCandidates(html: string, pageUrl: string): Candidate[] {
  const covers: string[] = []
  const icons: { href: string; size: number }[] = []
  for (const [tag] of html.matchAll(/<(?:meta|link)\b[^>]*>/gi)) {
    const attrs = attributes(tag)
    const name = (attrs.get('property') ?? attrs.get('name') ?? '').toLowerCase()
    const content = attrs.get('content')
    if (content && COVER_NAMES.includes(name)) covers.push(content)

    const rel = (attrs.get('rel') ?? '').toLowerCase().split(/\s+/)
    const href = attrs.get('href')
    if (!href) continue
    if (rel.some((r) => r.startsWith('apple-touch-icon'))) icons.push({ href, size: 180 })
    else if (rel.includes('icon')) icons.push({ href, size: parseInt(attrs.get('sizes') ?? '', 10) || 16 })
  }
  icons.sort((a, b) => b.size - a.size)

  const candidates: Candidate[] = []
  const add = (kind: Candidate['kind'], href: string): void => {
    if (!URL.canParse(href, pageUrl)) return
    const { href: url, protocol } = new URL(href, pageUrl)
    if (/^https?:$/.test(protocol) && !candidates.some((c) => c.url === url)) candidates.push({ kind, url })
  }
  covers.slice(0, 1).forEach((href) => add('cover', href))
  icons.slice(0, 2).forEach(({ href }) => add('icon', href))
  add('icon', '/apple-touch-icon.png')
  add('icon', '/favicon.ico')
  return candidates
}

// Lit au plus `limit` octets. null : trop gros et `partial` interdit.
async function readBody(res: Response, limit: number, partial: boolean): Promise<Buffer | null> {
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = (res.body as ReadableStream<Uint8Array> | null)?.getReader()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    if (size > limit) {
      await reader.cancel()
      if (!partial) return null
      break
    }
  }
  return Buffer.concat(chunks)
}

const get = (url: string, accept: string): Promise<Response> =>
  fetch(url, { headers: { ...HEADERS, Accept: accept }, signal: AbortSignal.timeout(TIMEOUT_MS) })

async function readImage({ kind, url }: Candidate): Promise<SitePreview | null> {
  try {
    const res = await get(url, 'image/*')
    const type = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? ''
    if (!res.ok || !/^image\/[\w.+-]+$/.test(type)) {
      await res.body?.cancel()
      return null
    }
    const body = await readBody(res, MAX_IMAGE_BYTES, false)
    return body && body.length > 0 ? { kind, type, body } : null
  } catch {
    return null // Image injoignable : la suivante est essayée.
  }
}

// Photo donnée par son adresse, ou par celle de la page qui la montre.
export async function fetchCover(url: string): Promise<SitePreview | null> {
  const image = await readImage({ kind: 'cover', url })
  if (image) return image
  const preview = await fetchSitePreview(url)
  return preview?.kind === 'cover' ? preview : null
}

// null : site injoignable (réseau local, page fermée) ou sans aucune image.
export async function fetchSitePreview(url: string): Promise<SitePreview | null> {
  let html = ''
  let pageUrl = url
  try {
    const res = await get(url, 'text/html')
    if (res.ok && res.headers.get('content-type')?.includes('html')) {
      pageUrl = res.url || url
      html = (await readBody(res, MAX_HTML_BYTES, true))?.toString('utf8') ?? ''
    } else {
      await res.body?.cancel()
    }
  } catch {
    // Page injoignable : son icône répond parfois quand même.
  }
  for (const candidate of imageCandidates(html, pageUrl)) {
    const image = await readImage(candidate)
    if (image) return image
  }
  return null
}
