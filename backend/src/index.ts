// backend/src/index.ts
import express from 'express'
import cors from 'cors'
import { env } from './lib/env'
import { errorHandler, notFound } from './middleware/errorHandler'
import healthRouter from './routes/health'
import entriesRouter from './routes/entries'

const app = express()

// ── Middleware globaux ──────────────────────────────────────────────────────
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter)
app.use('/api/entries', entriesRouter) // authenticate est appliqué dans le router lui-même

// ── Error handling ──────────────────────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

// ── Start ───────────────────────────────────────────────────────────────────
app.listen(env.PORT, () => {
  console.log(`🚀 Server running on http://localhost:${env.PORT} [${env.NODE_ENV}]`)
})

export default app
