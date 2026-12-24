// frontend/src/utils/imports/discord.ts
//
// Paquet de données Discord : un dossier par salon, avec tes propres messages.
// Seuls les identifiants sont lus. Ils contiennent l'heure d'envoi en UTC, plus
// sûre que le champ Timestamp, dont le format a changé d'une version à l'autre.
import { localIsoDate } from '@/utils/date'
import { ImportError, type ExportFile } from './files'
import type { ParsedImport } from './index'

const DISCORD_EPOCH = 1_420_070_400_000
const MESSAGE_FILE = /(^|\/)c?\d{15,20}\/messages\.(json|csv)$/i

// Par expression régulière, pas JSON.parse : ces nombres dépassent la
// précision de JavaScript, et Discord n'écrit pas toujours du JSON valide.
const JSON_ID = /"ID"\s*:\s*"?(\d{15,20})/g
const CSV_ID = /^"?(\d{15,20})"?,/gm

export async function parseDiscord(files: ExportFile[]): Promise<ParsedImport> {
  const channels = files.filter((f) => MESSAGE_FILE.test(f.path))
  if (channels.length === 0) {
    throw new ImportError('Aucun message dans ce fichier. Dépose le fichier package.zip reçu de Discord, sans le décompresser.')
  }

  const seen = new Set<string>()
  const days = new Map<string, number>()
  for (const file of channels) {
    const text = await file.text()
    for (const [, id] of text.matchAll(/\.csv$/i.test(file.path) ? CSV_ID : JSON_ID)) {
      if (seen.has(id)) continue
      seen.add(id)
      const date = localIsoDate(new Date(Number(BigInt(id) >> 22n) + DISCORD_EPOCH))
      days.set(date, (days.get(date) ?? 0) + 1)
    }
  }
  if (days.size === 0) throw new ImportError('Aucun message lisible dans ce paquet Discord.')
  return {
    items: [...days].map(([date, count]) => ({ date, count })),
    summary: `${seen.size.toLocaleString('fr-FR')} messages`,
  }
}
