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
// la doc officielle (https://enablebanking.com/docs/api/quick-start/). En
// revanche, la forme EXACTE des réponses de /auth, /sessions, /accounts et
// /accounts/{id}/balances (noms de champs précis) n'a pas pu être testée en
// conditions réelles ici (pas de compte Enable Banking enregistré). Le
// parsing ci-dessous est un best-effort basé sur la documentation et les
// conventions usuelles du secteur (Nordigen/GoCardless, Tink...) — à valider
// avec Clément lors du premier appel réel (voir logs bruts en dev) avant de
// considérer listAccounts/getAccountBalances comme fiables.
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

export interface EnableBankingAccount {
  // Champs incertains (à confirmer live) : uid est l'identifiant le plus
  // probable d'après les intégrations Enable Banking observées publiquement,
  // mais accountId/id sont gérés en repli par accountIdOf() ci-dessous.
  uid?: string
  account_id?: unknown
  id?: string
  name?: string
  product?: string
  currency?: string
}

export interface ExchangeCodeResult {
  session_id: string
  accounts: EnableBankingAccount[]
}

export async function exchangeCodeForSession(code: string): Promise<ExchangeCodeResult> {
  return request<ExchangeCodeResult>('/sessions', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export function accountIdOf(account: EnableBankingAccount): string | null {
  return account.uid ?? account.id ?? (typeof account.account_id === 'string' ? account.account_id : null)
}

export interface AccountBalance {
  balance_amount: { amount: string; currency: string }
  balance_type?: string
}

export async function getAccountBalances(accountId: string): Promise<AccountBalance[]> {
  const data = await request<{ balances: AccountBalance[] }>(`/accounts/${accountId}/balances`)
  return data.balances
}

// Re-récupère la liste des comptes autorisés pour une session déjà établie
// (sync périodique, sans repasser par un nouveau consentement PSD2). Forme
// de réponse supposée identique à celle de /sessions (POST) — à confirmer
// live, cf. avertissement en tête de fichier.
export async function getSession(sessionId: string): Promise<ExchangeCodeResult> {
  return request<ExchangeCodeResult>(`/sessions/${sessionId}`)
}
