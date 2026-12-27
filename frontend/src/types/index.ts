// frontend/src/types/index.ts

export type Domain =
  | 'SPORT'
  | 'HEALTH'
  | 'NUTRITION'
  | 'PERSONAL_DEVELOPMENT'
  | 'READING'
  | 'LEISURE'
  | 'FINANCE'
  | 'APARTMENT'

// Clé de couleur d'un onglet (attribut data-accent, teintes dans index.css).
export type Accent = Domain | 'GOALS'

export const DOMAIN_LABELS: Record<Domain, string> = {
  SPORT: 'Sport',
  HEALTH: 'Santé',
  NUTRITION: 'Nutrition',
  PERSONAL_DEVELOPMENT: 'Développement',
  READING: 'Lecture',
  LEISURE: 'Loisirs',
  FINANCE: 'Finance',
  APARTMENT: 'Appartement',
}

// Ordre d'affichage des domaines (navigation, dashboard, sélecteurs).
export const DOMAINS: Domain[] = [
  'SPORT',
  'HEALTH',
  'NUTRITION',
  'PERSONAL_DEVELOPMENT',
  'READING',
  'LEISURE',
  'FINANCE',
  'APARTMENT',
]

// Domaines affichés dans la navigation et la grille du dashboard. READING
// reste un domaine de données (entrées, objectifs) mais s'affiche dans la
// page Développement : il n'a pas d'entrée de menu propre.
export const NAV_DOMAINS: Domain[] = DOMAINS.filter((d) => d !== 'READING')

// Route de la page de chaque domaine.
export const DOMAIN_PATHS: Record<Domain, string> = {
  SPORT: '/sport',
  HEALTH: '/health',
  NUTRITION: '/nutrition',
  PERSONAL_DEVELOPMENT: '/personal-development',
  READING: '/personal-development',
  LEISURE: '/leisure',
  FINANCE: '/finance',
  APARTMENT: '/apartment',
}

export const DOMAIN_ICONS: Record<Domain, string> = {
  SPORT: '🏃',
  HEALTH: '❤️',
  NUTRITION: '🥗',
  PERSONAL_DEVELOPMENT: '🧠',
  READING: '📚',
  LEISURE: '🎮',
  FINANCE: '💰',
  APARTMENT: '🏠',
}

export interface Entry {
  id: string
  userId: string
  domain: Domain
  date: string // ISO date string
  metrics: Record<string, unknown>
  notes?: string
  source: string | null // application d'origine, null pour une saisie manuelle
  createdAt: string
  updatedAt: string
}

// Objectif quantitatif (targetValue défini : barre de progression) ou binaire
// (targetValue null : seul isCompleted compte). L'API renvoie null, jamais
// undefined, pour les champs optionnels.
export interface Goal {
  id: string
  userId: string
  domain: Domain
  title: string
  description: string | null
  targetValue: number | null
  currentValue: number | null
  unit: string | null
  deadline: string | null // ISO date string
  isCompleted: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateGoalInput {
  domain: Domain
  title: string
  description?: string | null
  targetValue?: number | null
  currentValue?: number | null
  unit?: string | null
  deadline?: string | null // "YYYY-MM-DD"
}

export type UpdateGoalInput = Partial<CreateGoalInput> & { isCompleted?: boolean }

export type GoalStatus = 'active' | 'completed' | 'all'

export interface Streak {
  current: number
  activeToday: boolean
}

export interface ApiResponse<T> {
  data: T
  total?: number
}

// Payload de création d'une entrée. `metrics` reste un Record générique côté
// front ; l'API le valide selon le domaine (backend/src/types/metrics.ts,
// clés inconnues refusées) et répond 422 avec le détail par champ. Chaque
// formulaire de domaine doit rester aligné sur ce schéma.
export interface CreateEntryInput {
  domain: Domain
  date: string // "YYYY-MM-DD"
  metrics: Record<string, unknown>
  notes?: string
}

// notes: null efface la note existante (absent = inchangée).
export type UpdateEntryInput = Partial<Omit<CreateEntryInput, 'domain' | 'notes'>> & {
  notes?: string | null
}

// ── Bank connections (Enable Banking / PSD2) ─────────────────────────────────
export type BankConnectionStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'ERROR'

export interface BankConnection {
  id: string
  userId: string
  aspspName: string
  aspspCountry: string
  sessionId: string | null
  validUntil: string | null
  status: BankConnectionStatus
  lastSyncedAt: string | null
  lastError: string | null
  createdAt: string
  updatedAt: string
}

export interface Aspsp {
  name: string
  country: string
  logo?: string
}

// ── Integrations (applications connectées, /api/integrations) ────────────────
// Applications dont on dépose l'export à la main.
export type FileProvider = 'amazon' | 'discord' | 'linkedin' | 'tv_time' | 'youtube'
export type IntegrationProvider =
  | 'garmin'
  | 'github'
  | 'google_calendar'
  | 'home_connect'
  | 'linky'
  | 'smart_life'
  | 'steam'
  | 'apple_health'
  | 'chrome_bookmarks'
  | FileProvider

// Un relevé automatique par jour : montrés dans les courbes, écartés des listes
// d'activités qu'ils rempliraient à eux seuls.
export const QUIET_SOURCES: readonly string[] = ['linky', 'smart_life', 'youtube', 'discord', 'linkedin'] satisfies IntegrationProvider[]

// Agendas tels que l'API les relaie : un export iCal complet chacun.
export interface AgendaFeed {
  connected: boolean
  calendars: string[]
}

export interface Integration {
  provider: IntegrationProvider
  accountLabel: string
  status: 'ACTIVE' | 'ERROR'
  lastSyncedAt: string | null
  lastError: string | null
}

// `token` : jeton d'envoi, rendu une seule fois, pour les sources qui envoient
// elles-mêmes leurs données.
export type ConnectedIntegration = Integration & { token?: string }

// Accès à valider sur le site de l'application avant de la connecter.
export interface DeviceAuthorization {
  deviceCode: string
  userCode: string
  verificationUrl: string
  expiresInSeconds: number
}

// Travaux et décoration de l'appartement.
export interface TodoInput {
  texte: string
  piece: string
  lien: string | null
}

export interface Todo extends TodoInput {
  id: string
  creeLe: string
  fait: boolean
  faitLe: string | null
}

// Meubles, équipement et décoration : achetés ou à acheter.
export interface FurnishingInput {
  nom: string
  type: string
  priorite: number | null // 1 : indispensable, 4 : gadget
  detail: string | null
  prixMin: number | null // estimation avant achat
  prixMax: number | null
  prix: number | null // payé
  date: string | null
  lien: string | null
  achete: boolean
}

export interface Furnishing extends FurnishingInput {
  id: string
}

// Fiche de l'appartement et événements de son achat (rubriques « etape »).
export type SheetSection = 'bien' | 'acces' | 'contacts' | `etape${1 | 2 | 3 | 4 | 5 | 6}`
export type EventPicto = 'visite' | 'offre' | 'document' | 'signature' | 'argent' | 'cles' | 'demarche'

export interface SheetItemInput {
  rubrique: SheetSection
  libelle: string // rôle d'un contact, titre d'un événement
  valeur: string | null // null : à compléter
  detail: string | null
  telephone: string | null
  email: string | null
  date: string | null
  picto: EventPicto | null
}

export interface SheetItem extends SheetItemInput {
  id: string
}

export type ChoreUnit = 'jour' | 'semaine' | 'mois' | 'annee' | 'besoin'

export interface ChoreInput {
  nom: string
  nombre: number // « toutes les 2 semaines » : nombre 2, unité semaine
  unite: ChoreUnit
  derniere: string | null // null : jamais faite
  conseil: string | null
  lien: string | null // tutoriel
}

export interface Chore extends ChoreInput {
  id: string
  prochaine: string | null
  aFaire: boolean
}

// Films et séries de TV Time. Sans `date` : vu avant la reprise de l'historique
// dans l'app, dont seule la date de saisie est connue.
export interface WatchLibrary {
  series: { id: number; title?: string; season: number; episode: number; date?: string }[]
  movies: { id: number; title?: string; date?: string }[]
  toWatch: { id: number; type: 'movie' | 'tv'; title?: string }[]
}

// Favori Chrome et ses visites, comptées depuis 90 jours avant la connexion.
export interface Bookmark {
  url: string
  title: string
  folder: string // « Barre de favoris / Recettes »
  addedAt: string | null
  visits: number
  recentVisits: number // sur 30 jours
  lastVisit: string | null
}

export interface BookmarkPreview {
  kind: 'cover' | 'icon' // image de partage du site, ou simple icône
  image: Blob
}

export interface IntegrationSyncResult {
  created: number
  updated: number
}

// ── Transactions (historique de paiements, tiré par sync() côté BankConnection) ──
// Catégorie réservée (backend/src/lib/categories.ts) : ni dépense ni revenu.
export const INTERNAL_TRANSFER = 'Virement interne'

export interface Transaction {
  id: string
  userId: string
  bankConnectionId: string
  externalAccountId: string
  externalTransactionId: string
  account: string
  date: string // ISO date string
  amount: number // signé : négatif = dépense, positif = revenu/entrée
  currency: string
  description: string | null
  category: string | null
  note: string | null // commentaire de l'utilisateur
  createdAt: string
}

// ── Tendances (GET /api/stats/trends, /api/stats/balances) ────────────────
export type TrendBucket = 'day' | 'week' | 'month'

export interface MetricAggregate {
  sum: number
  avg: number
  n: number // entrées de la période où la métrique est renseignée
}

export interface TrendPoint {
  period: string // YYYY-MM-DD, début de période (lundi pour les semaines)
  count: number
  metrics: Record<string, MetricAggregate>
}

export interface BalancePoint {
  period: string
  totals: Record<string, number> // par devise : soldes connus, ou dépenses de la période
}

// ── Agents IA (backend/src/agents/registry.ts) ──────────────────────────────
export interface AgentPublication {
  publication: unknown // propre à chaque agent
  publishedAt: string
}

export interface SessionBlock {
  nom: string
  series: string[]
  consigne?: string
}

export interface PlannedSession {
  date: string // "YYYY-MM-DD"
  titre: string
  dureeMin: number
  intensite: 'low' | 'medium' | 'high'
  blocs: SessionBlock[]
  commentaire?: string
}

// Séance de Turabdos terminée, rangée dans metrics.programme d'une entrée SPORT.
export interface CompletedProgramme {
  date: string
  titre: string
  blocs: Array<{ nom: string; series: Array<{ texte: string; fait: boolean }> }>
}

// Action proposée par un agent, cochée étape par étape puis archivée.
export interface AgentAction {
  titre: string
  echeance?: string // "YYYY-MM-DD"
  etapes: string[]
  commentaire?: string
}

export interface FinishActionInput {
  titre: string
  echeance?: string
  etapes: Array<{ texte: string; fait: boolean }>
  commentaire?: string // celui de l'utilisateur
  date: string
}

export type FinishedAction = FinishActionInput & { id: string }

export interface ProjectionScenario {
  nom: string
  versementMensuel: number
  rendementAnnuelPct: number
  hypothese: string
}

export interface Projection {
  devise: string
  capitalDepart: number
  annees: number
  scenarios: ProjectionScenario[]
}

export interface FinancePublication {
  actions: AgentAction[]
  projection?: Projection
}

export interface BudgetTracking {
  periode: string // "2026-12", "2026-T4" ou "2026"
  moisDisponibles: string[]
  devise: string
  categories: Array<{ nom: string; depense: number; plafond?: number }>
  nonClasse: number
  revenus: Array<{ nom: string; cle: string; montant: number }>
}

// Opération comptée dans une part du camembert.
export interface BudgetOperation extends Transaction {
  sens: 'depense' | 'revenu'
  cle: string // catégorie, '' à classer, ou source du revenu
}

// Dépense d'un jour, hors virements internes.
export interface SpendingOperation extends Transaction {
  recurrente: boolean // revient chaque mois
  nom: string // autre partie, lisible
}

export interface RecurringExpense {
  nom: string
  montant: number
  devise: string
  categorie: string | null
  jour: number // jour du mois
  derniere: string
  prochaine: string
}

export interface RecurringCalendar {
  depenses: RecurringExpense[]
  paye: Omit<RecurringExpense, 'categorie'> | null
}

export interface Position {
  placement: string
  valeur: string
  symbole: string // Yahoo Finance : « MC.PA », « NVDA »
  nombre: number
  prixAchat: number // en euros, par action
  dateAchat?: string // "YYYY-MM-DD"
}

export interface Dividend {
  parAction: number // en euros, brut, par an
  rendement: number // % du cours
  frequence: 'mensuel' | 'trimestriel' | 'semestriel' | 'annuel'
  dernier: string
}

// Proposé par Gauthiériche à partir de l'actualité.
export interface SellThreshold {
  sens: 'baisse' | 'hausse' // vendre si le cours passe sous le prix, ou s'il l'atteint
  prix: number // en euros
  justification: string
  sources: Array<{ titre: string; url: string }>
  publieLe: string
}

export interface PortfolioReturns {
  annees: Array<{ annee: number; taux: number; enCours: boolean }>
  moyen: number | null
  sansDate: number
}

export interface PortfolioLine extends Position {
  cours: number | null // en euros, null : pas encore reçu
  heure: string | null
  dividende: Dividend | null
  seuil: SellThreshold | null
}

export interface PortfolioPoint {
  semaine: string
  valeur: number
}

export interface Portfolio {
  lignes: PortfolioLine[]
  historique: PortfolioPoint[]
  rendement: PortfolioReturns
  erreur: string | null
}

export type InvestmentId = 'scpi' | 'per' | 'assurance_vie'

// Relevé saisi à la main.
export interface InvestmentStatement {
  date: string // "YYYY-MM-DD"
  valeur: number
  verse: number | null // total versé depuis l'ouverture
  revenus: number // reçus depuis le relevé précédent
}

export interface Investment {
  id: InvestmentId
  nom: string
  support: string
  releves: InvestmentStatement[] // du plus ancien au plus récent
  rendement: Pick<PortfolioReturns, 'annees' | 'moyen'>
  prochain: string | null
}

export interface SaveStatementsInput {
  date: string
  releves: Partial<Record<InvestmentId, { valeur: number; verse?: number; revenus?: number }>>
}
