// frontend/src/utils/imports/index.ts
import type { FileProvider, WatchLibrary } from '@/types'
import { parseAmazon } from './amazon'
import { parseDiscord } from './discord'
import { listFiles, type ExportFile } from './files'
import { parseLinkedin } from './linkedin'
import { parseTvTime } from './tvtime'
import { parseYoutube } from './youtube'

export interface ParsedImport {
  // Un jour ou une commande, au format de backend/src/integrations/fileImports.ts.
  items: { date: string }[]
  summary: string
  // TV Time : listes complètes, y compris ce qui n'a pas de date.
  library?: WatchLibrary
  warning?: string
}

const PARSERS: Record<FileProvider, (files: ExportFile[]) => Promise<ParsedImport>> = {
  amazon: parseAmazon,
  discord: parseDiscord,
  linkedin: parseLinkedin,
  tv_time: parseTvTime,
  youtube: parseYoutube,
}

export async function readExport(provider: FileProvider, uploads: File[]): Promise<ParsedImport> {
  const { items, ...rest } = await PARSERS[provider](await listFiles(uploads))
  return { items: items.sort((a, b) => a.date.localeCompare(b.date)), ...rest }
}
