// frontend/src/utils/imports/tvtime.ts
//
// Sauvegarde de l'app TV Time (tv-time.org), format « tvtime-export » : des
// identifiants TMDB sans titres, chaque film vu, et pour chaque série le
// dernier épisode vu seulement.
import { localIsoDate } from '@/utils/date'
import type { WatchLibrary } from '@/types'
import { ImportError, type ExportFile } from './files'
import type { ParsedImport } from './index'
import { fetchTitles } from './titles'

// Au-delà, la journée est une reprise d'historique cochée d'un coup : ses
// dates sont celles de la saisie, pas du visionnage.
const MAX_TITLES_PER_DAY = 15

interface Backup {
  watchlist: { type: 'movie' | 'tv'; tmdb_id: number }[]
  watched_movies: { tmdb_id: number; watched_at: string }[]
  progress: { tmdb_id: number; season: number; episode: number; watched_at: string }[]
}

type Row = Record<string, unknown>

const isId = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0
const isIndex = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0

function rows<T>(value: unknown, isValid: (row: Row) => boolean): T[] {
  if (!Array.isArray(value)) return []
  return value.filter((row): row is T => typeof row === 'object' && row !== null && isValid(row as Row))
}

async function readBackup(files: ExportFile[]): Promise<Backup> {
  for (const file of files.filter((f) => /\.json$/i.test(f.path))) {
    const content = (await file.text().then(JSON.parse).catch(() => null)) as Row | null
    if (content?.format !== 'tvtime-export') continue
    if (content.version !== 1 || content.id_source !== 'tmdb') {
      throw new ImportError('TV Time a changé le format de sa sauvegarde : cette version ne sait pas la lire.')
    }
    const isDated = (row: Row) => isId(row.tmdb_id) && !Number.isNaN(Date.parse(String(row.watched_at)))
    return {
      watchlist: rows(content.watchlist, (r) => isId(r.tmdb_id) && (r.type === 'movie' || r.type === 'tv')),
      watched_movies: rows(content.watched_movies, isDated),
      progress: rows(content.progress, (r) => isDated(r) && isIndex(r.season) && isIndex(r.episode)),
    }
  }
  throw new ImportError("Aucune sauvegarde TV Time dans ce fichier. Elle s'appelle tvtime-backup.json.")
}

export async function parseTvTime(files: ExportFile[]): Promise<ParsedImport> {
  const { watchlist, watched_movies, progress } = await readBackup(files)
  const watched = [...watched_movies, ...progress]
  if (watched.length + watchlist.length === 0) throw new ImportError('Cette sauvegarde TV Time est vide.')

  const perDay = new Map<string, number>()
  for (const { watched_at } of watched) {
    const day = localIsoDate(new Date(watched_at))
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
  }
  const dateOf = (watchedAt: string): { date?: string } => {
    const date = localIsoDate(new Date(watchedAt))
    return (perDay.get(date) ?? 0) > MAX_TITLES_PER_DAY ? {} : { date }
  }

  const seen = {
    movie: new Set(watched_movies.map((m) => m.tmdb_id)),
    tv: new Set(progress.map((s) => s.tmdb_id)),
  }
  const pending = watchlist.filter((w) => !seen[w.type].has(w.tmdb_id))
  const idsOf = (type: 'movie' | 'tv') => [
    ...new Set([...seen[type], ...pending.filter((w) => w.type === type).map((w) => w.tmdb_id)]),
  ]
  const [movieTitles, seriesTitles] = await Promise.all([
    fetchTitles('movie', idsOf('movie')),
    fetchTitles('tv', idsOf('tv')),
  ])
  const titles = { movie: movieTitles, tv: seriesTitles }
  const titled = (type: 'movie' | 'tv', id: number) => {
    const title = titles[type].get(id)
    return { id, ...(title && { title }) }
  }

  const library: WatchLibrary = {
    series: progress.map((s) => ({
      ...titled('tv', s.tmdb_id),
      season: s.season,
      episode: s.episode,
      ...dateOf(s.watched_at),
    })),
    movies: watched_movies.map((m) => ({ ...titled('movie', m.tmdb_id), ...dateOf(m.watched_at) })),
    toWatch: pending.map((w) => ({ type: w.type, ...titled(w.type, w.tmdb_id) })),
  }
  const items = [
    ...library.series.flatMap((s) => (s.date ? [{ ...s, type: 'tv' as const, date: s.date }] : [])),
    ...library.movies.flatMap((m) => (m.date ? [{ ...m, type: 'movie' as const, date: m.date }] : [])),
  ]

  const all = [...library.series, ...library.movies, ...library.toWatch]
  const untitled = all.filter((entry) => !entry.title).length
  return {
    items,
    library,
    summary:
      `${library.movies.length} films vus, ${library.series.length} séries suivies et ${library.toWatch.length} titres à voir, ` +
      `dont ${items.length} visionnages datés`,
    ...(untitled > 0 && {
      warning:
        untitled === all.length
          ? "Les titres n'ont pas pu être chargés : tu peux importer quand même, puis refaire l'import plus tard."
          : `${untitled} titres sont introuvables : un lien vers leur fiche TMDB les remplace.`,
    }),
  }
}
