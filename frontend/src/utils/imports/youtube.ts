// frontend/src/utils/imports/youtube.ts
//
// Google Takeout, « historique » au format JSON. Les noms de dossiers suivent
// la langue du compte : c'est le contenu qui dit s'il s'agit de vidéos.
import { localIsoDate } from '@/utils/date'
import { ImportError, type ExportFile } from './files'
import type { ParsedImport } from './index'

interface Activity {
  titleUrl?: unknown
  time?: unknown
  header?: unknown
  details?: { name?: unknown }[]
}

const isAd = ({ details }: Activity) =>
  Array.isArray(details) && details.some((d) => String(d?.name).includes('Google Ads'))

export async function parseYoutube(files: ExportFile[]): Promise<ParsedImport> {
  const candidates = files.filter((f) => /\.json$/i.test(f.path) && /watch|histor/i.test(f.path))
  const seen = new Set<string>()
  const days = new Map<string, { date: string; music: boolean; count: number }>()

  for (const file of candidates) {
    const content: unknown = await file.text().then(JSON.parse).catch(() => null)
    if (!Array.isArray(content)) continue
    for (const activity of content as (Activity | null)[]) {
      const { titleUrl, time, header } = activity ?? {}
      // Écarte recherches, publications et publicités.
      if (typeof titleUrl !== 'string' || typeof time !== 'string') continue
      if (!/youtube\.com\/watch\?/.test(titleUrl) || isAd(activity as Activity)) continue
      const at = new Date(time)
      const view = `${time} ${titleUrl}`
      if (Number.isNaN(at.getTime()) || seen.has(view)) continue
      seen.add(view)

      const date = localIsoDate(at)
      const music = header === 'YouTube Music' || titleUrl.includes('//music.')
      const key = `${date} ${music}`
      const day = days.get(key) ?? { date, music, count: 0 }
      day.count += 1
      days.set(key, day)
    }
  }

  if (days.size === 0) {
    throw new ImportError(
      files.some((f) => /(watch|histor)[^/]*\.html$/i.test(f.path))
        ? "Cet export est au format HTML. Refais-le dans Google Takeout en choisissant JSON pour l'historique."
        : "Aucun historique de visionnage dans ce fichier. Il s'appelle watch-history.json dans l'export.",
    )
  }
  return { items: [...days.values()], summary: `${seen.size.toLocaleString('fr-FR')} vidéos et morceaux` }
}
