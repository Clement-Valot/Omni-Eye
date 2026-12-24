// backend/src/integrations/fileImports.ts
//
// Sources sans accès automatique : l'utilisateur dépose l'export de
// l'application. Le navigateur lit le fichier (frontend/src/utils/imports/) et
// n'envoie que ce qui est enregistré : ni titres de vidéos YouTube, ni messages, ni
// adresses de livraison ne quittent son appareil.
import { z } from 'zod'
import { appError } from '../lib/errors'
import type { ExternalEntry, PushConnector } from './types'

const day = z.string().date()
const count = z.number().int().positive().max(100_000)

function importer<T>(
  accountLabel: string,
  schema: z.ZodType<T[]>,
  toEntry: (item: T) => ExternalEntry,
): PushConnector {
  return {
    accountLabel,
    parse(payload) {
      const parsed = z.object({ items: schema }).safeParse(payload)
      if (!parsed.success) throw appError('Import illisible', 422)
      return parsed.data.items.map(toEntry)
    },
  }
}

const YoutubeDays = z.array(z.object({ date: day, music: z.boolean(), count }).strict())

export const youtubeImporter = importer('Export Google Takeout', YoutubeDays, ({ date, music, count: n }) => ({
  domain: 'LEISURE',
  externalId: `${music ? 'music' : 'video'}:${date}`,
  date,
  metrics: music ? { tracks: n } : { videos: n },
  defaults: music
    ? { activity: 'YouTube Music', category: 'music' }
    : { activity: 'YouTube', category: 'screen' },
}))

const DiscordDays = z.array(z.object({ date: day, count }).strict())

export const discordImporter = importer('Export Discord', DiscordDays, ({ date, count: n }) => ({
  domain: 'LEISURE',
  externalId: `messages:${date}`,
  date,
  metrics: { messages: n },
  defaults: { activity: 'Discord', category: 'other' },
}))

const AmazonOrders = z.array(
  z
    .object({
      id: z.string().trim().min(1).max(100),
      date: day,
      label: z.string().trim().min(1).max(200),
      cost: z.number().finite().positive().max(1_000_000), // en euros
    })
    .strict(),
)

export const amazonImporter = importer('Export Amazon', AmazonOrders, ({ id, date, label, cost }) => ({
  domain: 'LEISURE',
  externalId: `order:${id}`,
  date,
  metrics: { cost },
  defaults: { activity: label, category: 'shopping' },
}))

const LinkedinDays = z.array(
  z
    .object({ date: day, interactions: count.optional(), connections: count.optional() })
    .strict()
    .refine((d) => d.interactions !== undefined || d.connections !== undefined),
)

export const linkedinImporter = importer('Export LinkedIn', LinkedinDays, ({ date, ...metrics }) => ({
  domain: 'PERSONAL_DEVELOPMENT',
  externalId: `day:${date}`,
  date,
  metrics,
  defaults: { activity: 'LinkedIn', category: 'network' },
}))

const tmdbId = z.number().int().positive()
const title = z.string().trim().min(1).max(200).optional()
const episode = z.number().int().min(0).max(100_000)

const TvTimeViews = z.array(
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('movie'), id: tmdbId, title, date: day }).strict(),
    z.object({ type: z.literal('tv'), id: tmdbId, title, season: episode, episode, date: day }).strict(),
  ]),
)

const WatchLibrary = z
  .object({
    series: z.array(z.object({ id: tmdbId, title, season: episode, episode, date: day.optional() }).strict()).max(10_000),
    movies: z.array(z.object({ id: tmdbId, title, date: day.optional() }).strict()).max(10_000),
    toWatch: z.array(z.object({ id: tmdbId, type: z.enum(['movie', 'tv']), title }).strict()).max(10_000),
  })
  .strict()

export const tvTimeImporter: PushConnector = {
  ...importer('Sauvegarde TV Time', TvTimeViews, (view) => {
    const isMovie = view.type === 'movie'
    const position = isMovie ? '' : ` S${view.season} E${view.episode}`
    const known = view.title && `${view.title}${position}`
    return {
      domain: 'LEISURE',
      externalId: isMovie ? `movie:${view.id}` : `episode:${view.id}:${view.season}:${view.episode}`,
      date: view.date,
      // Dans les mesures : un titre absent au premier import est complété au suivant.
      metrics: known ? { activity: known } : {},
      defaults: { activity: `${isMovie ? 'Film' : 'Série'} TMDB ${view.id}${position}`, category: 'screen' },
    }
  }),
  parseLibrary(payload) {
    const parsed = z.object({ library: WatchLibrary }).safeParse(payload)
    if (!parsed.success) throw appError('Import illisible', 422)
    return parsed.data.library
  },
}
