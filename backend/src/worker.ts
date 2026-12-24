// backend/src/worker.ts
//
// Point d'entrée Cloudflare Workers. httpServerHandler branche le serveur
// node:http d'Express sur le modèle requête/réponse de Workers ; le port n'est
// qu'une clé de routage interne, rien n'écoute réellement sur le réseau.
import { httpServerHandler } from 'cloudflare:node'
import app from './app'
import type { SyncSlot } from './integrations/registry'
import { runWithDb } from './lib/prisma'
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
    await runWithDb(() => integrationsService.syncAll(SLOTS[cron] ?? 'night'))
  },
} satisfies ExportedHandler
