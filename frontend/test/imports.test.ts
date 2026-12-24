import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js/index-native.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readExport } from '../src/utils/imports'

// Fuseau fixé à Europe/Paris par le script de test (package.json).
async function zip(files: Record<string, string>): Promise<File> {
  const writer = new ZipWriter(new BlobWriter())
  for (const [path, text] of Object.entries(files)) await writer.add(path, new TextReader(text))
  return new File([await writer.close()], 'export.zip')
}

describe('YouTube', () => {
  const view = (time: string, id: string, extra = {}) => ({
    header: 'YouTube',
    title: 'Vous avez regardé une vidéo',
    titleUrl: `https://www.youtube.com/watch?v=${id}`,
    time,
    ...extra,
  })

  it('compte les vidéos par jour local, sans publicités ni recherches', async () => {
    const history = JSON.stringify([
      view('2026-12-20T23:30:00.000Z', 'a'), // le 21 à Paris
      view('2026-12-21T10:00:00Z', 'b'),
      view('2026-12-21T10:00:00Z', 'b'),
      view('2026-12-21T11:00:00Z', 'ad', { details: [{ name: 'Provenant de Google Ads' }] }),
      view('2026-12-21T12:00:00Z', 'm', { header: 'YouTube Music' }),
      { header: 'YouTube', title: 'Vidéo supprimée', time: '2026-12-21T12:00:00Z' },
      null,
    ])
    const search = JSON.stringify([
      { titleUrl: 'https://www.youtube.com/results?search_query=x', time: '2026-12-21T12:00:00Z' },
    ])
    const root = 'Takeout/YouTube et YouTube Music/historique'
    const file = await zip({ [`${root}/watch-history.json`]: history, [`${root}/search-history.json`]: search })
    expect((await readExport('youtube', [file])).items).toEqual([
      { date: '2026-12-21', music: false, count: 2 },
      { date: '2026-12-21', music: true, count: 1 },
    ])
  })

  it('explique un export au format HTML', async () => {
    const file = await zip({ 'Takeout/YouTube et YouTube Music/historique/watch-history.html': '<html>' })
    await expect(readExport('youtube', [file])).rejects.toThrow('format HTML')
  })
})

describe('Discord', () => {
  // Identifiant dont les 42 bits de poids fort donnent l'heure d'envoi.
  const idAt = (iso: string, n = 0) => String((BigInt(Date.parse(iso) - 1_420_070_400_000) << 22n) + BigInt(n))

  it('compte les messages, dans les deux formats, même en JSON invalide', async () => {
    const file = await zip({
      'Messages/index.json': '{"111111111111111111": "Secret"}',
      'Messages/c111111111111111111/channel.json': '{"id": "111111111111111111"}',
      'Messages/c111111111111111111/messages.json': `[{"ID": ${idAt('2026-12-20T23:30:00Z')}, "Contents": "cite \\"ID\\": 999999999999999999"}, {"ID": "${idAt('2026-12-21T10:00:00Z')}", "Contents": "a\nb"},]`,
      'messages/222222222222222222/messages.csv': `ID,Timestamp,Contents,Attachments\n${idAt('2026-12-22T10:00:00Z', 1)},2026-12-22 10:00:00,"salut",\n`,
    })
    const { items, summary } = await readExport('discord', [file])
    expect(items).toEqual([
      { date: '2026-12-21', count: 2 },
      { date: '2026-12-22', count: 1 },
    ])
    expect(summary).toBe('3 messages')
  })
})

describe('LinkedIn', () => {
  it('additionne les deux archives par jour, malgré les notes et les noms suffixés', async () => {
    const basic = await zip({
      'Connections.csv':
        'Notes:\n"Certaines adresses, masquées, manquent."\n\nFirst Name,Last Name,URL,Email Address,Company,Position,Connected On\nAna,B,,,"X, Y",Z,01 Oct 2026\nBob,C,,,,,01 Oct 2026\n',
    })
    const complete = await zip({
      'Shares_123456.csv':
        'Date,ShareLink,ShareCommentary,SharedUrl,MediaUrl,Visibility\n2026-10-01 23:30:00,https://l,"deux\nlignes",,,PUBLIC\n',
      'Reactions_123456.csv': 'Date,Type,Link\n2026-10-02 08:00:00,LIKE,https://l\n',
      'messages.csv': 'DATE,CONTENT\n2026-10-03 08:00:00 UTC,secret\n',
    })
    const { items, summary } = await readExport('linkedin', [basic, complete, basic])
    expect(items).toEqual([
      { date: '2026-10-01', connections: 2 },
      { date: '2026-10-02', interactions: 2 }, // 23 h 30 UTC : le lendemain à Paris
    ])
    expect(summary).toBe('2 interactions et 2 nouvelles relations')
  })

  it('signale des dates illisibles', async () => {
    const file = new File(['Date,Type,Link\nhier,LIKE,x'], 'Reactions.csv')
    await expect(readExport('linkedin', [file])).rejects.toThrow('format')
  })
})

describe('Amazon', () => {
  const file = (name: string, ...lines: string[]) => new File([lines.join('\r\n')], name)

  it('regroupe les articles par commande, sans annulations ni autres devises', async () => {
    const old = file(
      'Retail.OrderHistory.1.csv',
      '\uFEFF"Website","Order ID","Order Date","Currency","Total Owed","Order Status","Product Name"',
      '"Amazon.fr","408-1","2026-11-30T23:30:00Z","EUR","1,049.90","Closed","Clavier ""Pro"", noir"',
      '"Amazon.fr","408-1","2026-11-30T23:30:00Z","EUR","10.05","Closed","Câble"',
      '"Amazon.fr","408-2","2026-12-02T10:00:00Z","EUR","20.00","Cancelled","Souris"',
      '"Amazon.com","111-3","2026-12-03T10:00:00Z","USD","30.00","Closed","Book"',
      '"Amazon.fr","408-4","2026-12-04T10:00:00Z","EUR","Not Available","Closed","Lampe"',
    )
    const recent = file(
      'Order History.csv',
      'Currency,Order Date,Order ID,Order Status,Product Name,Total Amount',
      'EUR,2026-11-30T23:30:00Z,408-1,Closed,Clavier,1049.90',
      'EUR,2026-12-05,408-5,Closed,Livre,12.5',
    )
    const { items, summary } = await readExport('amazon', [old, recent])
    expect(items).toEqual([
      { id: '408-1', date: '2026-12-01', label: 'Clavier "Pro", noir (+1)', cost: 1059.95 },
      { id: '408-5', date: '2026-12-05', label: 'Livre', cost: 12.5 },
    ])
    expect(summary).toContain('2 commandes (1 articles')
  })

  it('signale un fichier sans commandes ou un format inconnu', async () => {
    await expect(readExport('amazon', [file('photo.csv', 'a,b')])).rejects.toThrow('Aucune commande')
    await expect(readExport('amazon', [file('Order History.csv', 'a,b', '1,2')])).rejects.toThrow('format')
  })
})

describe('TV Time', () => {
  afterEach(() => vi.unstubAllGlobals())

  const bulk = Array.from({ length: 16 }, (_, i) => ({ tmdb_id: 100 + i, watched_at: '2026-07-26T13:29:03.626Z' }))
  const backup = {
    format: 'tvtime-export',
    version: 1,
    id_source: 'tmdb',
    watchlist: [
      { type: 'movie', tmdb_id: 7, added_at: '2026-07-26T13:29:03.194Z' },
      { type: 'tv', tmdb_id: 7, added_at: '2026-07-26T13:29:03.194Z' },
    ],
    // 23 h 30 UTC = le lendemain à Paris.
    watched_movies: [...bulk, { tmdb_id: 7, watched_at: '2026-09-26T23:30:00Z' }],
    progress: [{ tmdb_id: 50, season: 3, episode: 21, watched_at: '2026-12-24T08:56:02Z' }],
  }
  const upload = (content: unknown) => [new File([JSON.stringify(content)], 'tvtime-backup.json')]

  it('ne date pas une reprise en masse, et sépare films et séries de même numéro', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const isMovie = String(init.body).includes('P4947')
      const label = (id: string, value: string) => ({ id: { value: id }, itemLabel: { value } })
      return Response.json({
        results: { bindings: isMovie ? [label('7', 'Un film'), label('100', 'Q42')] : [label('50', 'Une série')] },
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { items, library, warning } = await readExport('tv_time', upload(backup))
    expect(items).toEqual([
      { type: 'movie', id: 7, title: 'Un film', date: '2026-09-27' },
      { type: 'tv', id: 50, title: 'Une série', season: 3, episode: 21, date: '2026-12-24' },
    ])
    expect(library?.movies).toHaveLength(17)
    expect(library?.movies[0]).toEqual({ id: 100 })
    expect(library?.toWatch).toEqual([{ type: 'tv', id: 7 }])
    expect(warning).toContain('17 titres')
  })

  it('reste importable sans Wikidata, et refuse un autre fichier', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('réseau')))
    const { items, warning } = await readExport('tv_time', upload(backup))
    expect(items).toHaveLength(2)
    expect(warning).toContain("n'ont pas pu")
    await expect(readExport('tv_time', upload({ format: 'autre' }))).rejects.toThrow('Aucune sauvegarde')
    await expect(readExport('tv_time', upload({ ...backup, version: 2 }))).rejects.toThrow('format')
  })
})
