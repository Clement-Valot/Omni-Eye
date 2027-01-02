// backend/src/app.ts
//
// Front et API sont servis par le même Worker (même origine) : plus de CORS.
// Les assets statiques sont servis par Cloudflare avant d'atteindre ce code ;
// seules les requêtes /api/* et la découverte OAuth du connecteur Claude
// arrivent ici (cf. run_worker_first dans wrangler.jsonc).
import express from 'express'
import { prismaScope } from './lib/prisma'
import { errorHandler, notFound } from './middleware/errorHandler'
import { rateLimit } from './middleware/rateLimit'
import { securityHeaders } from './middleware/securityHeaders'
import healthRouter from './routes/health'
import entriesRouter from './routes/entries'
import bankConnectionsRouter from './routes/bankConnections'
import transactionsRouter from './routes/transactions'
import investmentsRouter from './routes/investments'
import portfolioRouter from './routes/portfolio'
import choresRouter from './routes/chores'
import furnishingsRouter from './routes/furnishings'
import sheetRouter from './routes/sheet'
import domainTasksRouter from './routes/domainTasks'
import haradaRouter from './routes/harada'
import journalRouter from './routes/journal'
import businessRouter from './routes/business'
import todosRouter from './routes/todos'
import nutritionRouter from './routes/nutrition'
import notificationsRouter from './routes/notifications'
import goalsRouter from './routes/goals'
import statsRouter from './routes/stats'
import integrationsRouter from './routes/integrations'
import agentsRouter from './routes/agents'
import mcpRouter from './routes/mcp'

const app = express()

// ── Middleware globaux ──────────────────────────────────────────────────────
app.disable('x-powered-by')
app.use(securityHeaders)
app.use(rateLimit) // avant le parsing du body
// Des milliers de favoris dépassent 1 Mo ; un corps déjà lu est ignoré ensuite.
app.use('/api/integrations/chrome_bookmarks/ingest', express.json({ limit: '5mb' }))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(prismaScope)

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter)
app.use('/api/entries', entriesRouter) // authenticate est appliqué dans le router lui-même
app.use('/api/bank-connections', bankConnectionsRouter) // /callback public, le reste authentifié (cf. routes/bankConnections.ts)
app.use('/api/transactions', transactionsRouter) // authenticate est appliqué dans le router lui-même
app.use('/api/portfolio', portfolioRouter)
app.use('/api/investments', investmentsRouter)
app.use('/api/chores', choresRouter)
app.use('/api/furnishings', furnishingsRouter)
app.use('/api/apartment-sheet', sheetRouter)
app.use('/api/todos', todosRouter)
app.use('/api/domain-tasks', domainTasksRouter)
app.use('/api/harada', haradaRouter)
app.use('/api/journal', journalRouter)
app.use('/api/business', businessRouter)
app.use('/api/nutrition', nutritionRouter)
app.use('/api/notifications', notificationsRouter)
app.use('/api/goals', goalsRouter)
app.use('/api/stats', statsRouter)
app.use('/api/integrations', integrationsRouter)
app.use('/api/agents', agentsRouter)
app.use(mcpRouter) // connecteur Claude : jetons OAuth, refusés partout ailleurs

// ── Error handling ──────────────────────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

export default app
