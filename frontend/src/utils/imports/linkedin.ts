// frontend/src/utils/imports/linkedin.ts
//
// Archive LinkedIn, envoyée en deux fois : relations d'abord, publications,
// commentaires et réactions ensuite. Seules les dates sont lues.
import { localIsoDate } from '@/utils/date'
import { parseCsv } from './csv'
import { ImportError, type ExportFile } from './files'
import type { ParsedImport } from './index'

const FILE = /(^|\/)(Connections|Shares|InstantReposts|Comments|Reactions)(_\d+)?\.csv$/i
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// « 2026-10-01 08:30:00 », en UTC sans le dire, ou « 01 Oct 2026 ».
function parseDate(text: string): string | null {
  const [, day, time] = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(text) ?? []
  if (day) return localIsoDate(new Date(`${day}T${time}Z`))
  const [, d, name, year] = /^(\d{1,2}) ([a-z]{3})[a-z]* (\d{4})$/i.exec(text) ?? []
  const month = MONTHS.indexOf((name ?? '').toLowerCase()) + 1
  return month > 0 ? `${year}-${String(month).padStart(2, '0')}-${d.padStart(2, '0')}` : null
}

interface Day {
  date: string
  interactions?: number
  connections?: number
}

export async function parseLinkedin(files: ExportFile[]): Promise<ParsedImport> {
  const sources = files.filter((f) => FILE.test(f.path))
  if (sources.length === 0) {
    throw new ImportError("Aucune activité dans ce fichier. Dépose l'archive reçue de LinkedIn, sans la décompresser.")
  }

  const days = new Map<string, Day>()
  const seen = new Set<string>()
  const totals = { interactions: 0, connections: 0 }
  for (const file of sources) {
    const isConnections = /Connections[^/]*$/i.test(file.path)
    const kind = isConnections ? 'connections' : 'interactions'
    const title = isConnections ? 'Connected On' : 'Date'
    // Connections.csv commence par des notes : l'en-tête n'est pas la première ligne.
    const rows = parseCsv(await file.text()).map((row) => row.map((cell) => cell.trim()))
    const start = rows.findIndex((row) => row.includes(title))
    const column = rows[start]?.indexOf(title) ?? -1
    for (const row of start === -1 ? [] : rows.slice(start + 1)) {
      const date = parseDate(row[column] ?? '')
      // Le même fichier peut figurer dans les deux archives.
      const key = `${file.path.replace(/^.*\/|_\d+/g, '')} ${row.join('|')}`
      if (!date || seen.has(key)) continue
      seen.add(key)
      const day = days.get(date) ?? { date }
      day[kind] = (day[kind] ?? 0) + 1
      days.set(date, day)
      totals[kind] += 1
    }
  }
  if (days.size === 0) {
    throw new ImportError('Aucune date lisible : archive vide, ou LinkedIn a changé le format de ses fichiers.')
  }
  const n = (value: number) => value.toLocaleString('fr-FR')
  return {
    items: [...days.values()],
    summary: `${n(totals.interactions)} interactions et ${n(totals.connections)} nouvelles relations`,
  }
}
