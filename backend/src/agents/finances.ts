// backend/src/agents/finances.ts
//
// Ce que Gauthiériche lit. Les totaux sont calculés ici : un modèle se trompe
// en additionnant des centaines d'opérations.
import { agentsService } from '../services/agents.service'
import { bankConnectionsService } from '../services/bankConnections.service'
import { categoriesService } from '../services/categories.service'
import { INTERNAL_TRANSFER } from '../lib/categories'
import { budgetService } from '../services/budget.service'
import { entriesService } from '../services/entries.service'
import { goalsService } from '../services/goals.service'
import { investmentsService } from '../services/investments.service'
import { portfolioService } from '../services/portfolio.service'
import { transactionsService } from '../services/transactions.service'

const MAX_OPERATIONS = 1500

const day = (date: Date): string => date.toISOString().slice(0, 10)
const cents = (value: number): number => Math.round(value * 100) / 100

// Numéros de compte et de carte : inutiles à l'analyse, seule la fin reste
// pour distinguer deux comptes.
export function maskNumbers(label: string): string {
  return label
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/gi, (match) =>
      match.replace(/\D/g, '').length >= 10 ? `…${match.replace(/\s/g, '').slice(-4)}` : match,
    )
    .replace(/\d{9,}/g, (match) => `…${match.slice(-4)}`)
}

export async function readFinances(userId: string, months: number, today: string) {
  const [year, month] = today.split('-').map(Number)
  const from = day(new Date(Date.UTC(year, month - months, 1)))
  const [balances, operations, latest, connections, budget, categories, recurring, goals, portfolio, investments, previous, journal] = await Promise.all([
    // Sans borne de date : le dernier solde connu d'un compte peut être ancien.
    entriesService.list(userId, { domain: 'FINANCE', limit: 5000, offset: 0 }),
    transactionsService.list(userId, { from, to: today, limit: MAX_OPERATIONS, offset: 0 }),
    transactionsService.list(userId, { limit: 1, offset: 0 }),
    bankConnectionsService.list(userId),
    budgetService.period(userId, today),
    categoriesService.list(userId),
    budgetService.recurring(userId, today),
    goalsService.list(userId, { domain: 'FINANCE', status: 'all' }),
    portfolioService.get(userId),
    investmentsService.list(userId, today),
    agentsService.publication(userId, 'gauthieriche'),
    agentsService.journal(userId, 'gauthieriche'),
  ])

  // Du plus récent au plus ancien : le premier solde vu d'un compte, ou d'un
  // compte dans un mois, est le dernier relevé.
  const accounts = new Map<string, { type: unknown; devise: unknown; solde: unknown; date: string; parMois: Record<string, unknown> }>()
  for (const entry of balances.data) {
    const metrics = entry.metrics as Record<string, unknown>
    const name = maskNumbers(String(metrics.account))
    const date = day(entry.date)
    const account = accounts.get(name) ?? {
      type: metrics.accountType,
      devise: metrics.currency,
      solde: metrics.balance,
      date,
      parMois: {},
    }
    if (date >= from) account.parMois[date.slice(0, 7)] ??= metrics.balance
    accounts.set(name, account)
  }

  const totals = new Map<string, { mois: string; devise: string; revenus: number; depenses: number; operations: number }>()
  for (const { date, amount, currency, category } of operations.data) {
    if (category === INTERNAL_TRANSFER) continue
    const mois = day(date).slice(0, 7)
    const key = `${mois}|${currency}`
    const total = totals.get(key) ?? { mois, devise: currency, revenus: 0, depenses: 0, operations: 0 }
    if (amount > 0) total.revenus += amount
    else total.depenses -= amount
    total.operations += 1
    totals.set(key, total)
  }

  return {
    aujourdhui: today,
    depuis: from,
    comptes: [...accounts].map(([compte, account]) => ({ compte, ...account })),
    banque: {
      derniereOperation: latest.data[0] ? day(latest.data[0].date) : null,
      connexions: connections.map((connection) => ({
        banque: connection.aspspName,
        etat: connection.status,
        derniereSynchro: connection.lastSyncedAt && day(connection.lastSyncedAt),
      })),
    },
    parMois: [...totals.values()].map((total) => ({
      ...total,
      revenus: cents(total.revenus),
      depenses: cents(total.depenses),
    })),
    operations: operations.data.map((operation) => ({
      date: day(operation.date),
      montant: operation.amount,
      devise: operation.currency,
      libelle: operation.description && maskNumbers(operation.description),
      compte: maskNumbers(operation.account),
      categorie: operation.category,
      ...(operation.note && { commentaire: operation.note }),
    })),
    // Au-delà de la limite, les plus anciennes manquent aussi dans parMois.
    operationsNonLues: operations.total - operations.data.length,
    categories,
    budget: budget && { ...budget, revenus: budget.revenus.map(({ nom, montant }) => ({ nom, montant })) },
    depensesMensuelles: recurring,
    bourse: { lignes: portfolio.lignes, rendement: portfolio.rendement, erreur: portfolio.erreur },
    investissements: investments.map(({ id: _id, releves, ...investment }) => ({
      ...investment,
      dernierReleve: releves[releves.length - 1] ?? null,
      releves: releves.filter(({ date }) => date >= from).map(({ date, valeur }) => ({ date, valeur })),
    })),
    objectifs: goals.map((goal) => ({
      titre: goal.title,
      description: goal.description,
      cible: goal.targetValue,
      actuel: goal.currentValue,
      unite: goal.unit,
      echeance: goal.deadline && day(goal.deadline),
      atteint: goal.isCompleted,
    })),
    dernierePublication: previous,
    actionsTerminees: journal,
  }
}
