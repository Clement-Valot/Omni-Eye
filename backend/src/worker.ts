// backend/src/worker.ts
//
// Point d'entrée Cloudflare Workers. httpServerHandler branche le serveur
// node:http d'Express sur le modèle requête/réponse de Workers ; le port n'est
// qu'une clé de routage interne, rien n'écoute réellement sur le réseau.
import { httpServerHandler } from 'cloudflare:node'
import app from './app'
import { parisDay } from './agents/tools'
import type { SyncSlot } from './integrations/registry'
import { runWithDb } from './lib/prisma'
import { choresService } from './services/chores.service'
import { integrationsService } from './services/integrations.service'

const PORT = 3000
// Doivent rester identiques aux crons de wrangler.jsonc.
const SLOTS: Record<string, SyncSlot> = {
  '0 2 * * *': 'night',
  '41 7 * * *': 'morning',
  '*/30 * * * *': 'frequent',
}

app.listen(PORT)

export default {
  ...httpServerHandler({ port: PORT }),
  // Synchro des applications connectées (triggers.crons, wrangler.jsonc).
  async scheduled({ cron }) {
    const slot = SLOTS[cron] ?? 'night'
    await runWithDb(async () => {
      if (slot === 'morning') {
        try {
          await choresService.remind(parisDay(new Date()))
        } catch (err) {
          // Un rappel en échec n'empêche pas la synchro.
          console.error(`[chores] ${err instanceof Error ? err.message : String(err)}`)
        }
      }
      await integrationsService.syncAll(slot)
    })
  },
} satisfies ExportedHandler
