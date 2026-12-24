// frontend/src/utils/chromeExtension.ts
//
// Archive de l'extension Chrome, préparée dans le navigateur avec la clé
// d'envoi de l'utilisateur : rien à copier-coller.
import { BlobWriter, configure, TextReader, ZipWriter } from '@zip.js/zip.js/index-native.js'
import background from '@/extension/background.js?raw'
import popupHtml from '@/extension/popup.html?raw'
import popupJs from '@/extension/popup.js?raw'

// La CSP interdit les workers en blob:.
configure({ useWebWorkers: false })

const FOLDER = 'omni-eye-favoris'

export async function buildExtension(origin: string, token: string): Promise<Blob> {
  const manifest = {
    manifest_version: 3,
    name: 'Favoris Omni Eye',
    version: '1.0',
    description: 'Envoie tes favoris et leur nombre de visites à Omni Eye.',
    minimum_chrome_version: '120',
    permissions: ['alarms', 'bookmarks', 'history', 'storage'],
    host_permissions: [`${origin}/*`],
    background: { service_worker: 'background.js' },
    action: { default_popup: 'popup.html', default_title: 'Favoris Omni Eye' },
  }
  const config = { endpoint: `${origin}/api/integrations/chrome_bookmarks/ingest`, key: token }
  const files: Record<string, string> = {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'config.json': JSON.stringify(config, null, 2),
    'background.js': background,
    'popup.html': popupHtml,
    'popup.js': popupJs,
  }
  const zip = new ZipWriter(new BlobWriter('application/zip'))
  for (const [name, text] of Object.entries(files)) await zip.add(`${FOLDER}/${name}`, new TextReader(text))
  return zip.close()
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
