// backend/src/lib/enableBanking.ts
//
// Client bas niveau pour l'API Enable Banking (agrégation bancaire PSD2,
// https://enablebanking.com) — tier "Restricted Production" gratuit, limité
// aux comptes que l'utilisateur lie lui-même. Couvre Société Générale et
// (à confirmer à l'inscription) Revolut.
//
// AUTHENTIFICATION : Enable Banking utilise un JWT RS256 signé par une clé
// privée RSA (pas une simple clé d'API), avec `kid` = l'identifiant
// d'application obtenu après enregistrement dans le Control Panel
// (https://enablebanking.com/cp). Voir ENABLE_BANKING_APPLICATION_ID /
// ENABLE_BANKING_PRIVATE_KEY_BASE64 dans lib/env.ts.
//
// IMPORTANT — fiabilité de ce fichier : les endpoints et le format des
// requêtes (POST /auth, POST /sessions) sont documentés et vérifiés contre
// la doc officielle (https://enablebanking.com/docs/api/quick-start/).
//
// Confirmé en conditions réelles le 2026-08-23 (premier sync Revolut,
// logs Railway) : `GET/POST /sessions` renvoie `accounts` comme un tableau
// de STRINGS (les uid de compte directement), pas un tableau d'objets —
// ex. `"accounts": ["0c19ccb6-8c94-4ac6-a9b3-e703619edaa3"]`. L'ancien code
// traitait chaque élément comme un objet `{uid, id, account_id, name...}`
// et ne trouvait donc jamais d'identifiant (accountIdOf sur une string
// renvoie toujours null) — 0 compte synchronisé sans erreur. Corrigé :
// `accounts` est maintenant typé `string[]`, et le libellé du compte
// (nom/produit) est récupéré séparément via `getAccountDetails()`
// (GET /accounts/{id}) — forme de cette réponse-là encore non confirmée en
// conditions réelles, logs diagnostic conservés dans bankConnections.service
// jusqu'à validation sur au moins Revolut et Société Générale.
import { SignJWT, importPKCS8 } from 'jose'
import { env } from './env'
import type { AppError } from '../middleware/errorHandler'

const ISSUER = 'enablebanking.com'
const AUDIENCE = 'api.enablebanking.com'

export class EnableBankingNotConfiguredError extends Error {
  statusCode = 503

  constructor() {
    super(
      "Enable Banking n'est pas configuré (ENABLE_BANKING_APPLICATION_ID / " +
        'ENABLE_BANKING_PRIVATE_KEY_BASE64 manquants) — enregistrer une application ' +
        'sur https://enablebanking.com/cp puis renseigner les variables d\'environnement.',
    )
  }
}

function requireConfig(): { applicationId: string; privateKeyBase64: string } {
  if (!env.ENABLE_BANKING_APPLICATION_ID || !env.ENABLE_BANKING_PRIVATE_KEY_BASE64) {
    throw new EnableBankingNotConfiguredError()
  }
  return {
    applicationId: env.ENABLE_BANKING_APPLICATION_ID,
    privateKeyBase64: env.ENABLE_BANKING_PRIVATE_KEY_BASE64,
  }
}

// Un JWT par appel (durée de vie courte) plutôt qu'un cache : simplicité avant
// optimisation, le coût de signature RS256 est négligeable face à la latence
// réseau de l'appel HTTP qui suit.
async function signAppJwt(): Promise<string> {
  const { applicationId, privateKeyBase64 } = requireConfig()
  const pem = Buffer.from(privateKeyBase64, 'base64').toString('utf-8')

  let privateKey
  try {
    // Enable Banking fournit une clé au format PKCS8 ("BEGIN PRIVATE KEY").
    // Si le Control Panel a plutôt généré du PKCS1 ("BEGIN RSA PRIVATE KEY"),
    // la convertir avant encodage : openssl pkcs8 -topk8 -nocrypt -in key.pem -out key-pkcs8.pem
    privateKey = await importPKCS8(pem, 'RS256')
  } catch (err) {
    throw new Error(
      'Impossible de charger la clé privée Enable Banking (format PKCS8 attendu). ' +
        `Erreur d'origine : ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  return new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: applicationId, typ: 'JWT' })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime('5m')
    .sign(privateKey)
}

function apiError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError
  err.statusCode = statusCode
  return err
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const jwt = await signAppJwt()

  const res = await fetch(`${env.ENABLE_BANKING_API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    // 502 (pas 4xx/5xx tel quel) : l'erreur vient d'un service tiers, pas
    // d'une requête invalide de notre propre client.
    throw apiError(`Enable Banking API error ${res.status} on ${path}: ${body}`, 502)
  }

  return res.json() as Promise<T>
}

export interface Aspsp {
  name: string
  country: string
  logo?: string
}

export async function listAspsps(country: string): Promise<Aspsp[]> {
  const data = await request<{ aspsps: Aspsp[] }>(`/aspsps?country=${encodeURIComponent(country)}`)
  return data.aspsps
}

export interface StartAuthorizationParams {
  aspspName: string
  aspspCountry: string
  state: string
  redirectUrl: string
  // Durée de validité du consentement demandée — l'ASPSP peut la réduire
  // (voir maximum_consent_validity par banque dans la doc Enable Banking).
  validForDays?: number
}

export async function startAuthorization(
  params: StartAuthorizationParams,
): Promise<{ url: string }> {
  const validUntil = new Date(
    Date.now() + (params.validForDays ?? 90) * 24 * 60 * 60 * 1000,
  ).toISOString()

  return request<{ url: string }>('/auth', {
    method: 'POST',
    body: JSON.stringify({
      access: { valid_until: validUntil },
      aspsp: { name: params.aspspName, country: params.aspspCountry },
      state: params.state,
      redirect_url: params.redirectUrl,
      psu_type: 'personal',
    }),
  })
}

// `accounts` = tableau d'uid (string), confirmé live le 2026-08-23 — voir
// avertissement en tête de fichier. Un uid s'utilise tel quel comme
// accountId pour /accounts/{id}, /accounts/{id}/balances, etc.
export interface ExchangeCodeResult {
  session_id: string
  accounts: string[]
}

export async function exchangeCodeForSession(code: string): Promise<ExchangeCodeResult> {
  return request<ExchangeCodeResult>('/sessions', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export interface AccountBalance {
  balance_amount: { amount: string; currency: string }
  balance_type?: string
}

export async function getAccountBalances(accountId: string): Promise<AccountBalance[]> {
  const data = await request<{ balances: AccountBalance[] }>(`/accounts/${accountId}/balances`)
  return data.balances
}

// Détails d'un compte (nom, produit, IBAN...) — utilisé uniquement pour
// construire un libellé lisible, jamais pour l'identifiant (l'uid vient de
// session.accounts). Forme de réponse NON confirmée en conditions réelles —
// tous les champs sont optionnels et le service applique un repli sur
// accountId tronqué si rien n'est exploitable (voir logs diagnostic dans
// bankConnections.service.ts).
export interface EnableBankingAccountDetails {
  uid?: string
  name?: string
  product?: string
  currency?: string
  account_id?: { iban?: string }
}

export async function getAccountDetails(accountId: string): Promise<EnableBankingAccountDetails> {
  return request<EnableBankingAccountDetails>(`/accounts/${accountId}`)
}

// Re-récupère la liste des comptes autorisés pour une session déjà établie
// (sync périodique, sans repasser par un nouveau consentement PSD2). Forme
// de réponse confirmée identique à celle de /sessions (POST) le 2026-08-23.
export async function getSession(sessionId: string): Promise<ExchangeCodeResult> {
  return request<ExchangeCodeResult>(`/sessions/${sessionId}`)
}

// ── Transactions ────────────────────────────────────────────────────────────
// Forme de réponse NON confirmée en conditions réelles à l'écriture de ce
// code (2026-08-23) — deux bugs de parsing précédents sur ce même client
// (session.accounts, forme de getAccountDetails) imposent la prudence : tous
// les champs sont optionnels, normalizeTransaction() ci-dessous ne lève
// jamais d'exception et signale (au lieu de planter) une transaction dont le
// montant ou la date manquent — voir le log correspondant dans
// bankConnections.service.ts.
export interface EnableBankingTransactionRaw {
  transaction_amount?: { amount?: string; currency?: string }
  credit_debit_indicator?: 'DBIT' | 'CRDT'
  booking_date?: string
  value_date?: string
  // Le client lisait `remittance_information_unstructured`, absent de l'API :
  // toutes les opérations importées avant le 2026-12-24 sont sans libellé.
  remittance_information?: string[] | null
  creditor?: { name?: string | null } | null
  debtor?: { name?: string | null } | null
  entry_reference?: string
  transaction_id?: string
}

export interface AccountTransactionsPage {
  transactions: EnableBankingTransactionRaw[]
  continuation_key?: string | null
}

export async function getAccountTransactions(
  accountId: string,
  params: { dateFrom?: string; dateTo?: string; continuationKey?: string } = {},
): Promise<AccountTransactionsPage> {
  const query = new URLSearchParams()
  if (params.dateFrom) query.set('date_from', params.dateFrom)
  if (params.dateTo) query.set('date_to', params.dateTo)
  if (params.continuationKey) query.set('continuation_key', params.continuationKey)
  const qs = query.toString()
  return request<AccountTransactionsPage>(`/accounts/${accountId}/transactions${qs ? `?${qs}` : ''}`)
}

export interface NormalizedTransaction {
  externalId: string
  date: string // "YYYY-MM-DD"
  amount: number // signé : négatif = dépense, positif = revenu/entrée
  currency: string
  description: string | null
}

// `index` : position de la transaction dans sa page de résultats — sert
// uniquement à fabriquer un id de repli stable si la banque n'en fournit
// aucun exploitable (voir externalId ci-dessous). `accountId` désambiguïse ce
// repli entre comptes d'une même connexion.
export function normalizeTransaction(
  raw: EnableBankingTransactionRaw,
  index: number,
  accountId: string,
): NormalizedTransaction | null {
  const amountRaw = raw.transaction_amount?.amount
  const currency = raw.transaction_amount?.currency
  const date = raw.booking_date ?? raw.value_date
  if (amountRaw === undefined || !currency || !date) return null

  const magnitude = Math.abs(Number(amountRaw))
  let amount: number
  if (raw.credit_debit_indicator === 'DBIT') amount = -magnitude
  else if (raw.credit_debit_indicator === 'CRDT') amount = magnitude
  else amount = Number(amountRaw) // pas d'indicateur fourni : on fait confiance au signe déjà présent

  // L'autre partie d'abord (commerçant, employeur), puis le motif s'il ajoute quelque chose.
  const counterparty = (amount < 0 ? raw.creditor : raw.debtor)?.name?.trim() ?? ''
  const reason = (raw.remittance_information ?? []).join(' ').trim()
  const description =
    [counterparty, reason.toLowerCase() === counterparty.toLowerCase() ? '' : reason].filter(Boolean).join(' · ') || null

  const externalId =
    raw.entry_reference ??
    raw.transaction_id ??
    // Repli déterministe si la banque ne fournit aucun identifiant unique —
    // leçon du bug accountIdOf : mieux vaut une transaction dédoublonnée de
    // façon imparfaite qu'une transaction perdue silencieusement. Le
    // dédoublonnage reste correct tant qu'une resynchro renvoie un contenu
    // identique pour la même transaction (même date/montant/description/rang).
    `synth:${accountId}:${date}:${amountRaw}:${(description ?? '').slice(0, 40)}:${index}`

  return { externalId, date, amount, currency, description }
}
