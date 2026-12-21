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
  FINANCE: '💶',
  APARTMENT: '🏠',
}

export interface Entry {
  id: string
  userId: string
  domain: Domain
  date: string // ISO date string
  metrics: Record<string, unknown>
  notes?: string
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
// frontend/backend pour le MVP — aucune validation Zod par domaine n'existe
// encore côté API (dette technique volontaire, cf. ADR 001 : "Zod est la
// source de vérité pour la validation des métriques par domaine" reste à
// implémenter). Chaque formulaire de domaine (ex: SportEntryForm) est
// responsable de construire un `metrics` cohérent avec ce que sa page affiche.
export interface CreateEntryInput {
  domain: Domain
  date: string // "YYYY-MM-DD"
  metrics: Record<string, unknown>
  notes?: string
}

export type UpdateEntryInput = Partial<Omit<CreateEntryInput, 'domain'>>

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

// ── Transactions (historique de paiements, tiré par sync() côté BankConnection) ──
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
  createdAt: string
}
