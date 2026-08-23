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

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

// Durée de consentement demandée : 90 jours. L'ASPSP peut la réduire (voir
// maximum_consent_validity par banque dans la doc Enable Banking) — on
// stocke ici la valeur DEMANDÉE, pas nécessairement celle accordée, faute
// de champ de confirmation identifié dans la réponse de /sessions.
const REQUESTED_CONSENT_DAYS = 90

// Historique de transactions demandé à chaque synchro : 90 jours glissants.
// Au-delà, la plupart des ASPSP PSD2 ne garantissent plus l'historique sans
// ré-authentification forte (SCA) — pas de valeur à demander plus large.
const TRANSACTIONS_LOOKBACK_DAYS = 90
// Garde-fou anti-boucle infinie : si continuation_key ne se vide jamais
// (bug côté Enable Banking ou champ mal interprété), on s'arrête plutôt que
// de tourner indéfiniment sur un seul compte.
const MAX_TRANSACTION_PAGES = 20

// Tire et dédoublonne (upsert sur [bankConnectionId, externalTransactionId])
// l'historique de transactions d'un compte. Best-effort délibéré : un échec
// ici (endpoint down, format inattendu) est loggé mais ne fait PAS échouer
// sync() dans son ensemble — sync() en cas d'exception passe la connexion en
// status ERROR, ce qui désactive le bouton "Synchroniser" (cf.
// BankConnections.tsx : disabled tant que status !== 'ACTIVE') jusqu'à
// déconnexion/reconnexion manuelle. Un solde qui continue de se synchroniser
// malgré un souci ponctuel sur les transactions est nettement préférable à
// une connexion bloquée pour un problème sur une fonctionnalité secondaire.
async function syncAccountTransactions(
  userId: string,
  connection: { id: string; aspspName: string },
  accountId: string,
  accountLabel: string,
): Promise<number> {
  const dateTo = todayAsDate()
  const dateFrom = new Date(dateTo.getTime() - TRANSACTIONS_LOOKBACK_DAYS * 24 * 60 * 60 * 1000)

  let continuationKey: string | undefined
  let page = 0
  let upserted = 0

  do {
    const result = await enableBanking.getAccountTransactions(accountId, {
      dateFrom: isoDate(dateFrom),
      dateTo: isoDate(dateTo),
      continuationKey,
    })

    // Diagnostic temporaire (2026-08-23) : forme de /accounts/{id}/transactions
    // jamais observée en conditions réelles avant ce sprint — même prudence
    // que pour session.accounts et getAccountDetails avant eux. À retirer une
    // fois confirmée sur Revolut ET Société Générale.
    if (page === 0) {
      console.log(
        `[enable-banking][sync] connection=${connection.id} account=${accountId} transactions_count=${result.transactions.length} sample=${JSON.stringify(result.transactions.slice(0, 2))}`,
      )
    }

    for (let i = 0; i < result.transactions.length; i += 1) {
      const normalized = enableBanking.normalizeTransaction(result.transactions[i], page * 1000 + i, accountId)
      if (!normalized) {
        console.warn(
          `[enable-banking][sync] connection=${connection.id} account=${accountId} transaction ignorée (montant/devise/date manquants) — raw=${JSON.stringify(result.transactions[i])}`,
        )
        continue
      }

      await prisma.transaction.upsert({
        where: {
          bankConnectionId_externalTransactionId: {
            bankConnectionId: connection.id,
            externalTransactionId: normalized.externalId,
          },
        },
        create: {
          userId,
          bankConnectionId: connection.id,
          externalAccountId: accountId,
          externalTransactionId: normalized.externalId,
          account: accountLabel,
          date: new Date(normalized.date),
          amount: normalized.amount,
          currency: normalized.currency,
          description: normalized.description,
        },
        update: {
          account: accountLabel,
          date: new Date(normalized.date),
          amount: normalized.amount,
          currency: normalized.currency,
          description: normalized.description,
        },
      })
      upserted += 1
    }

    continuationKey = result.continuation_key ?? undefined
    page += 1
  } while (continuationKey && page < MAX_TRANSACTION_PAGES)

  if (continuationKey) {
    console.warn(
      `[enable-banking][sync] connection=${connection.id} account=${accountId} pagination arrêtée après ${MAX_TRANSACTION_PAGES} pages (garde-fou) — historique potentiellement incomplet`,
    )
  }

  return upserted
}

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

  // Tire le solde courant + l'historique de transactions (90 jours) de chaque
  // compte autorisé par la connexion. Le solde va dans Entry (domain
  // FINANCE) — même table que la saisie manuelle, ce qui permet à
  // FinancePage d'agréger les deux sources sans changement. Les transactions
  // vont dans le modèle dédié Transaction (voir schema.prisma — structuré
  // pour permettre l'agrégation SQL par catégorie/mois côté vue d'ensemble).
  // metrics.source='enable_banking' + externalAccountId/externalTransactionId
  // distinguent ces données des saisies manuelles et permettent le
  // dédoublonnage.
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
      let transactionsUpserted = 0

      // Diagnostic temporaire (2026-08-23) : confirmé live que session.accounts
      // est un tableau de strings (uid), pas d'objets — voir avertissement en
      // tête de enableBanking.ts. Log conservé pour les prochains ASPSP liés.
      console.log(
        `[enable-banking][sync] connection=${connection.id} aspsp=${connection.aspspName} accounts=${session.accounts.length} raw=${JSON.stringify(session.accounts)}`,
      )

      for (const accountId of session.accounts) {
        // Libellé du compte : confort d'affichage, jamais bloquant — utilisé
        // à la fois pour le solde et pour les transactions de ce compte.
        const details = await enableBanking.getAccountDetails(accountId).catch((err) => {
          console.warn(
            `[enable-banking][sync] connection=${connection.id} account=${accountId} getAccountDetails a échoué (repli sur l'id tronqué) : ${err instanceof Error ? err.message : String(err)}`,
          )
          return null
        })
        if (details) {
          console.log(
            `[enable-banking][sync] connection=${connection.id} account=${accountId} details=${JSON.stringify(details)}`,
          )
        }
        const accountLabel = `${connection.aspspName} · ${
          details?.name ?? details?.product ?? details?.account_id?.iban ?? accountId.slice(0, 8)
        }`

        // Solde
        const balances = await enableBanking.getAccountBalances(accountId)
        console.log(
          `[enable-banking][sync] connection=${connection.id} account=${accountId} balances=${JSON.stringify(balances)}`,
        )
        const primary = balances[0]
        if (!primary) {
          console.warn(
            `[enable-banking][sync] connection=${connection.id} account=${accountId} solde ignoré : réponse balances vide`,
          )
        } else {
          const balance = Number(primary.balance_amount.amount)
          const currency = primary.balance_amount.currency

          // Dédoublonnage applicatif : une connexion peut être synchronisée
          // plusieurs fois le même jour (bouton manuel + futur job planifié)
          // — on remplace le snapshot du jour plutôt que d'empiler des doublons.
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

        // Transactions — best-effort, voir commentaire de
        // syncAccountTransactions : un échec ici ne doit jamais faire
        // échouer la synchro du solde ni passer la connexion en ERROR.
        try {
          transactionsUpserted += await syncAccountTransactions(userId, connection, accountId, accountLabel)
        } catch (err) {
          console.warn(
            `[enable-banking][sync] connection=${connection.id} account=${accountId} pull transactions a échoué (solde tout de même synchronisé) : ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      }

      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: { lastSyncedAt: new Date(), lastError: null },
      })

      return { balances: createdEntries, transactionsUpserted }
    } catch (err) {
      await prisma.bankConnection.update({
        where: { id: connection.id },
        data: { status: 'ERROR', lastError: err instanceof Error ? err.message : String(err) },
      })
      throw err
    }
  },
}
