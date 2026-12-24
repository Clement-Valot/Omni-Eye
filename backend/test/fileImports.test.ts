import { describe, expect, it } from 'vitest'
import { FILE_IMPORTERS } from '../src/integrations/registry'
import { METRICS_SCHEMAS } from '../src/types/metrics'

describe('imports de fichiers', () => {
  it('rend des entrées enregistrables et stables', () => {
    const entries = [
      ...FILE_IMPORTERS.youtube.parse({
        items: [
          { date: '2026-12-20', music: false, count: 12 },
          { date: '2026-12-20', music: true, count: 3 },
        ],
      }),
      ...FILE_IMPORTERS.discord.parse({ items: [{ date: '2026-12-20', count: 40 }] }),
      ...FILE_IMPORTERS.amazon.parse({ items: [{ id: '408-1', date: '2026-12-01', label: 'Clavier', cost: 49.9 }] }),
      ...FILE_IMPORTERS.linkedin.parse({ items: [{ date: '2026-12-20', connections: 2 }] }),
      ...FILE_IMPORTERS.tv_time.parse({
        items: [
          { type: 'movie', id: 7, title: 'Un film', date: '2026-12-20' },
          { type: 'tv', id: 7, season: 3, episode: 21, date: '2026-12-20' },
        ],
      }),
    ]
    expect(entries.map((e) => [e.externalId, e.metrics])).toEqual([
      ['video:2026-12-20', { videos: 12 }],
      ['music:2026-12-20', { tracks: 3 }],
      ['messages:2026-12-20', { messages: 40 }],
      ['order:408-1', { cost: 49.9 }],
      ['day:2026-12-20', { connections: 2 }],
      ['movie:7', { activity: 'Un film' }],
      ['episode:7:3:21', {}],
    ])
    for (const e of entries) {
      expect(METRICS_SCHEMAS[e.domain].safeParse({ ...e.defaults, ...e.metrics }).error).toBeUndefined()
    }
  })

  it('refuse une donnée en trop ou mal formée', () => {
    const item = { date: '2026-12-20', count: 1 }
    expect(() => FILE_IMPORTERS.discord.parse({ items: [{ ...item, contents: 'secret' }] })).toThrow('illisible')
    expect(() => FILE_IMPORTERS.discord.parse({ items: [{ ...item, date: '20/12/2026' }] })).toThrow('illisible')
    expect(() => FILE_IMPORTERS.linkedin.parse({ items: [{ date: '2026-12-20' }] })).toThrow('illisible')
    expect(() => FILE_IMPORTERS.tv_time.parseLibrary?.({ items: [] })).toThrow('illisible')
    expect(() => FILE_IMPORTERS.discord.parse(null)).toThrow('illisible')
  })
})
