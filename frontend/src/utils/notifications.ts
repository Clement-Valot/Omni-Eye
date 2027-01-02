// frontend/src/utils/notifications.ts
//
// Centre de notifications, calculé à partir des listes de chaque page : une
// tâche cochée en disparaît sans autre enregistrement. Seules les informations
// lues sont enregistrées (`id`, qui change si le même fait se reproduit).
import type { AgentAction, BankConnection, Chore, Domain, Investment, PlannedSession, PortfolioLine, Todo } from '@/types'
import { DOMAIN_PATHS, NAV_DOMAINS } from '@/types'
import type { DomainTask } from '@/types/harada'
import type { Nutrition } from '@/types/nutrition'
import { addDays } from './date'
import { dueInvestments } from './investments'
import { batchRecipes, groceryLines, mondayOf, weekLabel } from './nutrition'
import { formatCurrency } from './format'
import { isReached } from './portfolio'

export interface AppNotification {
  id: string
  kind: 'task' | 'info'
  domain: Domain | null // null : aucun domaine (agenda, favoris)
  title: string
  detail: string
  count: number // tâches regroupées ; 0 pour une information
  to: string // page et onglet ouverts au clic
}

export interface SourceFailure {
  provider: string
  name: string
  domain: Domain | null
  lastSyncedAt: string | null
}

export interface NotificationSources {
  chores?: Chore[]
  todos?: Todo[]
  sessions?: PlannedSession[] | null
  actions?: AgentAction[] | null
  investments?: Investment[]
  banks?: BankConnection[]
  lines?: PortfolioLine[]
  nutrition?: Nutrition
  domainTasks?: DomainTask[]
  routines?: { nom: string; domaine: Domain }[] // de la grille, encore à faire sur la période
  failures?: SourceFailure[]
}

const SHOWN = 3

const listed = (names: string[]): string =>
  names.slice(0, SHOWN).join(', ') + (names.length > SHOWN ? ` et ${names.length - SHOWN} de plus` : '')
const plural = (count: number, one: string, many: string): string => `${count} ${count > 1 ? many : one}`

function group(id: string, domain: Domain, names: string[], [one, many]: [string, string], to: string): AppNotification[] {
  if (names.length === 0) return []
  return [{ id, kind: 'task', domain, title: plural(names.length, one, many), detail: listed(names), count: names.length, to }]
}

const info = (id: string, domain: Domain | null, title: string, detail: string, to: string): AppNotification => ({
  id,
  kind: 'info',
  domain,
  title,
  detail,
  count: 0,
  to,
})

function bankNotifications(banks: BankConnection[], today: string): AppNotification[] {
  return banks.flatMap(({ id, aspspName, status, validUntil, lastSyncedAt }) => {
    if (status === 'EXPIRED' || (status !== 'PENDING' && validUntil && validUntil.slice(0, 10) < today)) {
      return [{ id: `banque|${id}`, kind: 'task' as const, domain: 'FINANCE' as const, title: `Reconnecter ${aspspName}`, detail: "L'autorisation de la banque a expiré", count: 1, to: '/finance' }]
    }
    if (status !== 'ERROR') return []
    return [info(`banque|${id}|${lastSyncedAt}`, 'FINANCE', `${aspspName} ne se synchronise plus`, 'Détail dans « Connecter une banque »', '/finance')]
  })
}

function nutritionNotifications(data: Nutrition, today: string): AppNotification[] {
  // Même semaine que l'onglet Courses : la suivante dès le samedi.
  const monday = mondayOf(addDays(today, 2))
  const missing = groceryLines(data, monday, today).filter(({ pris }) => !pris)
  const tomorrow = addDays(today, 1)
  const batches = mondayOf(tomorrow) === tomorrow ? batchRecipes(data, tomorrow) : []
  return [
    ...(missing.length > 0
      ? [{
          id: 'courses',
          kind: 'task' as const,
          domain: 'NUTRITION' as const,
          title: 'Faire les courses',
          detail: `${weekLabel(monday, today)} : ${plural(missing.length, 'article', 'articles')} à prendre`,
          count: 1, // un passage en magasin, pas une tâche par article
          to: '/nutrition?onglet=courses',
        }]
      : []),
    ...(batches.length > 0 ? [info(`batch|${today}`, 'NUTRITION', 'Batch cooking ce soir', batches.join(', '), '/nutrition?onglet=menu')] : []),
  ]
}

export function buildNotifications(sources: NotificationSources, today: string): AppNotification[] {
  const { chores, todos, sessions, actions, investments, banks, lines, nutrition, domainTasks, routines, failures } = sources
  return [
    // Les séances à venir ne sont pas encore à faire.
    ...group('seances', 'SPORT', (sessions ?? []).filter(({ date }) => date <= today).map(({ titre }) => titre), ['séance à faire', 'séances à faire'], '/sport'),
    ...group('actions', 'FINANCE', (actions ?? []).map(({ titre }) => titre), ['action de Gauthiériche', 'actions de Gauthiériche'], '/finance?onglet=actions'),
    ...group('releves', 'FINANCE', dueInvestments(investments ?? [], today).map(({ nom }) => nom), ['relevé du mois à saisir', 'relevés du mois à saisir'], '/finance?onglet=placements'),
    ...bankNotifications(banks ?? [], today),
    ...(lines ?? []).flatMap(({ valeur, cours, seuil }) =>
      seuil && isReached(seuil, cours)
        ? [info(`seuil|${valeur}|${seuil.sens}|${seuil.prix}`.slice(0, 300), 'FINANCE', `Seuil de vente atteint : ${valeur}`, `Cours ${formatCurrency(cours!, 'EUR')}, seuil ${formatCurrency(seuil.prix, 'EUR')}`, '/finance?onglet=placements')]
        : [],
    ),
    ...group('menage', 'APARTMENT', (chores ?? []).filter(({ aFaire }) => aFaire).map(({ nom }) => nom), ['tâche ménagère', 'tâches ménagères'], '/apartment'),
    ...group('travaux', 'APARTMENT', (todos ?? []).filter(({ fait }) => !fait).map(({ texte }) => texte), ['action travaux et décoration', 'actions travaux et décoration'], '/apartment'),
    ...NAV_DOMAINS.flatMap((domain) => [
      ...group(
        `routines|${domain}`,
        domain,
        (routines ?? []).filter(({ domaine }) => domaine === domain).map(({ nom }) => nom),
        ['routine à faire', 'routines à faire'],
        DOMAIN_PATHS[domain],
      ),
      ...group(
        `domaine|${domain}`,
        domain,
        (domainTasks ?? []).filter(({ domaine, aFaire }) => domaine === domain && aFaire).map(({ nom }) => nom),
        ['tâche de ta grille à faire', 'tâches de ta grille à faire'],
        DOMAIN_PATHS[domain],
      ),
    ]),
    ...(nutrition ? nutritionNotifications(nutrition, today) : []),
    ...(failures ?? []).map(({ provider, name, domain, lastSyncedAt }) =>
      info(`connexion|${provider}|${lastSyncedAt}`, domain, `${name} ne se synchronise plus`, 'Détail dans Connexions', '/integrations'),
    ),
  ]
}

export function tasksByDomain(notifications: AppNotification[]): Partial<Record<Domain, number>> {
  const counts: Partial<Record<Domain, number>> = {}
  for (const { domain, count } of notifications) if (domain && count > 0) counts[domain] = (counts[domain] ?? 0) + count
  return counts
}
