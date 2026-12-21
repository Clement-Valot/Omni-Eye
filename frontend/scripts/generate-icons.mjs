// frontend/scripts/generate-icons.mjs
//
// Rend les icônes PNG de la PWA à partir des SVG sources. À relancer
// seulement si le logo change (les PNG sont versionnés) :
//   node scripts/generate-icons.mjs
// Nécessite Playwright + Chromium installés localement (non listés en
// dépendance : outil ponctuel, pas une étape du build).
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))

// [source, fichier de sortie, taille en px]
const ICONS = [
  ['public/favicon.svg', 'public/pwa-192x192.png', 192],
  ['public/favicon.svg', 'public/pwa-512x512.png', 512],
  // Maskable et iOS : fond plein bord à bord, le système applique son masque.
  ['pwa/icon-full-bleed.svg', 'public/maskable-icon-512x512.png', 512],
  ['pwa/icon-full-bleed.svg', 'public/apple-touch-icon-180x180.png', 180],
]

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
)
const page = await browser.newPage()
for (const [source, output, size] of ICONS) {
  const svg = await readFile(`${root}${source}`, 'utf8')
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  )
  await page.locator('svg').screenshot({ path: `${root}${output}`, omitBackground: true })
  console.log(`${output} (${size}×${size})`)
}
await browser.close()
