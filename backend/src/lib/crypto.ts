// backend/src/lib/crypto.ts
//
// Chiffrement applicatif des identifiants tiers (AES-256-GCM, WebCrypto).
// `context` est authentifié (AAD) : un chiffré recopié sur la ligne d'un autre
// utilisateur ou d'une autre application ne se déchiffre pas.
import { env } from './env'
import { appError } from './errors'

const VERSION = 'v1'
const IV_BYTES = 12

async function loadKey(): Promise<CryptoKey> {
  if (!env.INTEGRATIONS_ENCRYPTION_KEY) {
    throw appError(
      "Connexions non configurées : le secret INTEGRATIONS_ENCRYPTION_KEY manque sur le Worker",
      503,
    )
  }
  const raw = Buffer.from(env.INTEGRATIONS_ENCRYPTION_KEY, 'base64')
  if (raw.length !== 32) {
    throw appError('INTEGRATIONS_ENCRYPTION_KEY invalide : 32 octets en base64 attendus', 503)
  }
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function encryptJson(value: unknown, context: string): Promise<string> {
  const key = await loadKey()
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const encoder = new TextEncoder()
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(context) },
    key,
    encoder.encode(JSON.stringify(value)),
  )
  return [VERSION, Buffer.from(iv).toString('base64'), Buffer.from(data).toString('base64')].join('.')
}

export async function decryptJson(payload: string, context: string): Promise<unknown> {
  const key = await loadKey()
  const [version, iv, data] = payload.split('.')
  try {
    if (version !== VERSION || !iv || !data) throw new Error('format')
    const plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: Buffer.from(iv, 'base64'),
        additionalData: new TextEncoder().encode(context),
      },
      key,
      Buffer.from(data, 'base64'),
    )
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    throw appError('Identifiants illisibles (clé de chiffrement changée ?) : reconnecte cette application', 409)
  }
}
