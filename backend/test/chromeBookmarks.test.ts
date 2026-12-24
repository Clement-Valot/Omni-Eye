import { afterEach, describe, expect, it, vi } from 'vitest'
import { chromeBookmarksConnector, visitedBookmarks } from '../src/integrations/chromeBookmarks'
import { fetchSitePreview, imageCandidates } from '../src/integrations/sitePreview'

const bookmark = (key: string) => ({ url: `https://${key}`, title: key, folder: '', addedAt: null, key })
const merge = (previous: unknown, days: Record<string, Record<string, number>>, now: string, keys = ['a.fr', 'b.fr']) =>
  chromeBookmarksConnector.mergeState?.(previous, { bookmarks: keys.map(bookmark), days }, new Date(now))

describe('favoris Chrome', () => {
  it('cumule les visites sans compter deux fois un jour renvoyé', () => {
    const first = merge(null, { '2026-12-20': { 'a.fr': 3 }, '2026-12-21': { 'a.fr': 1 } }, '2026-12-21T12:00:00Z')
    const second = merge(first, { '2026-12-21': { 'a.fr': 4, 'inconnu.fr': 9 } }, '2026-12-22T12:00:00Z')
    expect(visitedBookmarks(second, new Date('2026-12-22T12:00:00Z'))).toMatchObject([
      { url: 'https://a.fr', visits: 7, recentVisits: 7, lastVisit: '2026-12-21' },
      { url: 'https://b.fr', visits: 0, lastVisit: null },
    ])
  })

  it('garde le total des jours que Chrome a oubliés', () => {
    const first = merge(null, { '2026-12-20': { 'a.fr': 3 } }, '2026-12-21T12:00:00Z')
    const later = merge(first, { '2027-05-01': { 'a.fr': 2 } }, '2027-05-01T12:00:00Z')
    const again = merge(later, { '2027-05-01': { 'a.fr': 2 } }, '2027-05-01T13:00:00Z') as { days: object }
    expect(Object.keys(again.days)).toEqual(['2027-05-01'])
    expect(visitedBookmarks(again, new Date('2027-05-01T13:00:00Z'))[0]).toMatchObject({
      visits: 5,
      recentVisits: 2,
      lastVisit: '2027-05-01',
    })
  })

  it('refuse un lien qui n’est pas une page web, et une liste vide', () => {
    const send = (bookmarks: unknown[]) =>
      chromeBookmarksConnector.mergeState?.(null, { bookmarks, days: {} }, new Date())
    expect(() => send([{ ...bookmark('a.fr'), url: 'javascript:alert(1)' }])).toThrow('illisible')
    expect(() => send([])).toThrow('illisible')
  })
})

describe('aperçu d’un site', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('préfère l’image de partage, puis la plus grande icône', () => {
    const html = `<link rel="icon" sizes="32x32" href="/p.png"><link rel='apple-touch-icon' href='touch.png'>
      <meta content="//cdn.fr/i.jpg?a=1&amp;b=2" property="og:image"><meta name="twitter:image" content="javascript:x">`
    expect(imageCandidates(html, 'https://a.fr/x/').map((c) => c.url)).toEqual([
      'https://cdn.fr/i.jpg?a=1&b=2',
      'https://a.fr/x/touch.png',
      'https://a.fr/p.png',
      'https://a.fr/apple-touch-icon.png',
      'https://a.fr/favicon.ico',
    ])
  })

  it('passe à la suite quand une image manque ou n’en est pas une', async () => {
    const pages: Record<string, Response> = {
      'https://a.fr/': new Response('<meta property="og:image" content="/i.jpg">', { headers: { 'content-type': 'text/html' } }),
      'https://a.fr/i.jpg': new Response('<html>', { headers: { 'content-type': 'text/html' } }),
      'https://a.fr/favicon.ico': new Response('icône', { headers: { 'content-type': 'image/x-icon' } }),
    }
    vi.stubGlobal('fetch', async (url: string) => pages[url] ?? new Response('', { status: 404 }))
    expect(await fetchSitePreview('https://a.fr/')).toMatchObject({ kind: 'icon', type: 'image/x-icon' })
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('réseau')))
    expect(await fetchSitePreview('http://192.168.1.1/')).toBeNull()
  })
})
