// backend/src/lib/prisma.ts
//
// Sur Workers, un socket TCP ouvert pendant une requête ne peut pas être
// réutilisé par une autre (le runtime le bloque, la 2e requête reste pendante).
// Le singleton global du temps de Railway est donc remplacé par UN client par
// requête HTTP, porté par AsyncLocalStorage pour que les services gardent leur
// signature actuelle (pas de `db` à passer en paramètre partout).
//
// Le pooling réel est fait par Hyperdrive côté réseau : instancier un client
// par requête ne coûte qu'un handshake local vers Hyperdrive, pas vers Supabase.
import { AsyncLocalStorage } from 'node:async_hooks'
import { env as cfEnv, waitUntil } from 'cloudflare:workers'
import type { NextFunction, Request, Response } from 'express'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'
import { env } from './env'

interface RequestDbScope {
  client?: PrismaClient
}

const storage = new AsyncLocalStorage<RequestDbScope>()

// Middleware Express : ouvre un scope par requête. Le client n'est instancié
// qu'au premier appel à db() — une requête qui ne touche pas la BDD (404,
// callback invalide…) n'ouvre aucune connexion.
export function prismaScope(_req: Request, res: Response, next: NextFunction): void {
  const scope: RequestDbScope = {}

  // 'close' est émis dans tous les cas (réponse envoyée ou connexion coupée),
  // contrairement à 'finish'. waitUntil garde l'isolate en vie le temps de la
  // déconnexion sans retarder la réponse.
  res.on('close', () => {
    if (scope.client) waitUntil(scope.client.$disconnect())
  })

  storage.run(scope, () => next())
}

// Même scope pour le code exécuté hors requête HTTP (cron, cf. worker.ts).
export async function runWithDb<T>(fn: () => Promise<T>): Promise<T> {
  const scope: RequestDbScope = {}
  try {
    return await storage.run(scope, fn)
  } finally {
    await scope.client?.$disconnect()
  }
}

export function db(): PrismaClient {
  const scope = storage.getStore()
  if (!scope) {
    throw new Error('db() appelé hors du scope d\'une requête (middleware prismaScope manquant ?)')
  }
  if (!scope.client) {
    const adapter = new PrismaPg({ connectionString: cfEnv.HYPERDRIVE.connectionString })
    scope.client = new PrismaClient({
      adapter,
      log: env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    })
  }
  return scope.client
}
