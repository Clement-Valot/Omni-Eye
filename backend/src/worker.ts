// backend/src/worker.ts
//
// Point d'entrée Cloudflare Workers. httpServerHandler branche le serveur
// node:http d'Express sur le modèle requête/réponse de Workers ; le port n'est
// qu'une clé de routage interne, rien n'écoute réellement sur le réseau.
import { httpServerHandler } from 'cloudflare:node'
import app from './app'
import { runWithDb } from './lib/prisma'
import { integrationsService } from './services/integrations.service'

const PORT = 3000
// Doit rester identique au second cron de wrangler.jsonc.
const MORNING_CRON = '41 7 * * *'

app.listen(PORT)

export default {
  ...httpServerHandler({ port: PORT }),
  // Synchro quotidienne des applications connectées (triggers.crons, wrangler.jsonc).
  async scheduled({ cron }) {
    await runWithDb(() => integrationsService.syncAll(cron === MORNING_CRON ? 'morning' : 'night'))
  },
} satisfies ExportedHandler
