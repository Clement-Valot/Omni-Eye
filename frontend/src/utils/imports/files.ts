// frontend/src/utils/imports/files.ts
//
// Fichiers déposés par l'utilisateur. Une archive n'est pas décompressée en
// entier : seuls les fichiers utiles sont lus, un par un, même dans un export
// de plusieurs gigaoctets.
import { BlobReader, configure, TextWriter, ZipReader } from '@zip.js/zip.js/index-native.js'

// La CSP interdit les workers en blob:.
configure({ useWebWorkers: false })

// Erreur dont le message est destiné à l'utilisateur.
export class ImportError extends Error {}

export interface ExportFile {
  path: string
  text: () => Promise<string>
}

async function isZip(file: File): Promise<boolean> {
  const [p, k] = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  return p === 0x50 && k === 0x4b // « PK »
}

export async function listFiles(uploads: File[]): Promise<ExportFile[]> {
  const files: ExportFile[] = []
  for (const upload of uploads) {
    if (!(await isZip(upload))) {
      files.push({ path: upload.name, text: () => upload.text() })
      continue
    }
    const entries = await new ZipReader(new BlobReader(upload)).getEntries().catch(() => {
      throw new ImportError(`L'archive ${upload.name} est illisible. Télécharge-la à nouveau.`)
    })
    for (const entry of entries) {
      if (!entry.directory) files.push({ path: entry.filename, text: () => entry.getData(new TextWriter()) })
    }
  }
  return files
}
