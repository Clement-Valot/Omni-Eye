// backend/src/services/bankConnections.service.ts
import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { env } from '../lib/env'
import * as enableBanking from '../lib/enableBanking'
import type { StartAuthorizationDto } from '../types/bankConnection'
import type { AppError } from '../middleware/errorHandler'

function apiError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError
  err.statusCode = statusCode
  return err
}

function callbackUrl(): string {
  return `${env.BACKEND_URL}/api/bank-connections/callback`
}

function todayAsDate(): Date {
  return new Date(new Date().toISOString().slice(0, 10))
}

// Durée de consentement demandée : 90 jours. L'ASPSP peut la réduire (voir
// maximum_consent_validity par banque dans la doc Enable Banking) — on
// stocke ici la valeur DEMANDÉE, pas nécessairement celle accordée, faute
// de champ de confirmation identifié dans la réponse de /sessions.
const REQUESTED_CONSENT_DAYS = 90

export const bankConnectionsService = {
  async list(userId: string) {
    return prisma.bankConnection.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })
  },

  // Toute requête est systématiquement scopée par userId — même barrière
  // d'isolation applicative que entries.service.ts (RLS non fiable, cf. dette
  // technique documentée).
  async startAuthorization(userId: string, dto: StartAuthorizationDto) {
    const authState = randomUUID()
    const validUntil = new Date(Date.now() + REQUESTED_CONSENT_DAYS * 24 * 60 * 60 * 1000)

    const connection = await prisma.bankConnection.create({
      data: {
        userId,
        aspspName: dto.aspspName,
        aspspCountry: dto.aspspCountry,
        authState,
        validUntil,
        status: 'PENDING',
      },
    })

    try {
      const { url } = await enableBanking.startAuthorization({
        aspspName: dto.aspspName,
        aspspCountry: dto.aspspCountry,
        state: authState,
        redirectUrl: callbackUrl(),
        validForDays: REQUESTED_CONSENT_DAYS,
      })
      return { url, connectionId: connection.id }
    } catch (err) {
      // Le PENDING orphelin est inoffensif (jamais retourné comme actif) mais
      // autant le marquer explicitement plutôt que de laisser un état ambigu.
      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: { status: 'ERROR', lastError: err instanceof Error ? err.message : String(err) },
      })
      throw err
    }
  },

  // Appelé par la route publique GET /callback (pas de JWT Supabase : c'est
  // le navigateur de l'utilisateur, redirigé par Enable Banking après le
  // parcours PSD2 chez sa banque). authState est le seul jeton de sécurité
  // ici — à usage unique, on le consomme (met à null) dès qu'on le trouve,
  // que l'échange réussisse ou non, pour empêcher le replay.
  async handleCallback(code: string, state: string): Promise<{ success: boolean }> {
    const connection = await prisma.bankConnection.findUnique({ where: { authState: state } })
    if (!connection || connection.status !== 'PENDING') {
      return { success: false }
    }

    try {
      const result = await enableBanking.exchangeCodeForSession(code)
      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: {
          authState: null,
          sessionId: result.session_id,
          status: 'ACTIVE',
          lastError: null,
        },
      })
      return { success: true }
    } catch (err) {
      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: {
          authState: null,
          status: 'ERROR',
          lastError: err instanceof Error ? err.message : String(err),
        },
      })
      return { success: false }
    }
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const existing = await prisma.bankConnection.findFirst({ where: { id, userId } })
    if (!existing) return false
    await prisma.bankConnection.delete({ where: { id } })
    return true
  },

  // Tire le solde courant de chaque compte autorisé par la connexion et le
  // pousse dans Entry (domain FINANCE) — même table que la saisie manuelle,
  // ce qui permet à FinancePage d'agréger les deux sources sans changement.
  // metrics.source='enable_banking' + metrics.externalAccountId distinguent
  // ces entries des saisies manuelles et permettent le dédoublonnage ci-dessous.
  async sync(userId: string, id: string) {
    const connection = await prisma.bankConnection.findFirst({ where: { id, userId } })
    if (!connection) return null

    if (connection.status !== 'ACTIVE' || !connection.sessionId) {
      throw apiError('Connexion inactive ou non autorisée — reconnecter le compte', 409)
    }

    try {
      const session = await enableBanking.getSession(connection.sessionId)
      const date = todayAsDate()
      const createdEntries = []

      // Diagnostic temporaire (2026-08-23) : la forme exacte des réponses
      // Enable Banking (/sessions/{id}, /accounts/{id}/balances) n'a jamais
      // été observée en conditions réelles avant ce sprint (voir avertissement
      // en tête de enableBanking.ts) — un premier sync silencieux à 0 compte
      // pour Clément a révélé qu'on ne peut pas diagnostiquer sans voir la
      // forme brute. À retirer une fois accountIdOf/getAccountBalances
      // confirmés fiables sur plusieurs banques.
      console.log(
        `[enable-banking][sync] connection=${connection.id} aspsp=${connection.aspspName} accounts=${session.accounts.length} raw=${JSON.stringify(session.accounts)}`,
      )

      for (const account of session.accounts) {
        const accountId = enableBanking.accountIdOf(account)
        if (!accountId) {
          console.warn(
            `[enable-banking][sync] connection=${connection.id} compte ignoré : aucun identifiant trouvé (uid/id/account_id absents) — raw=${JSON.stringify(account)}`,
          )
          continue
        }

        const balances = await enableBanking.getAccountBalances(accountId)
        console.log(
          `[enable-banking][sync] connection=${connection.id} account=${accountId} balances=${JSON.stringify(balances)}`,
        )
        const primary = balances[0]
        if (!primary) {
          console.warn(
            `[enable-banking][sync] connection=${connection.id} account=${accountId} ignoré : réponse balances vide`,
          )
          continue
        }

        const balance = Number(primary.balance_amount.amount)
        const currency = primary.balance_amount.currency
        const accountLabel = `${connection.aspspName} · ${account.name ?? account.product ?? accountId.slice(0, 8)}`

        // Dédoublonnage applicatif : une connexion peut être synchronisée
        // plusieurs fois le même jour (bouton manuel + futur job planifié) —
        // on remplace le snapshot du jour plutôt que d'empiler des doublons.
        await prisma.entry.deleteMany({
          where: {
            userId,
            domain: 'FINANCE',
            date,
            metrics: { path: ['externalAccountId'], equals: accountId },
          },
        })

        const entry = await prisma.entry.create({
          data: {
            userId,
            domain: 'FINANCE',
            date,
            metrics: {
              account: accountLabel,
              accountType: 'bank',
              balance,
              currency,
              source: 'enable_banking',
              externalAccountId: accountId,
            } as Prisma.InputJsonValue,
          },
        })
        createdEntries.push(entry)
      }

      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: { lastSyncedAt: new Date(), lastError: null },
      })

      return createdEntries
    } catch (err) {
      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: { status: 'ERROR', lastError: err instanceof Error ? err.message : String(err) },
      })
      throw err
    }
  },
}
