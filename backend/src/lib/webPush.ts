// backend/src/lib/webPush.ts
//
// Notifications push du navigateur, sans service tiers ni abonnement : message
// chiffré pour l'appareil (RFC 8291, aes128gcm) et signé par la clé VAPID de
// l'application (RFC 8292). WebCrypto seul.
const encoder = new TextEncoder()
const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const
const RECORD_SIZE = 4096
const TTL_SECONDS = 86_400 // téléphone éteint : livrée dans la journée, ou jamais
const TIMEOUT_MS = 10_000

export interface PushSubscription {
  endpoint: string
  p256dh: string
  auth: string
}

export interface VapidKeys {
  publicKey: string // point non compressé, base64url : applicationServerKey
  privateKey: JsonWebKey
}

interface SenderKeys {
  keys: CryptoKeyPair
  salt: Uint8Array
}

const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> => Uint8Array.from(Buffer.from(value, 'base64url'))
const toBase64Url = (value: ArrayBuffer | Uint8Array | string): string =>
  (typeof value === 'string' ? Buffer.from(value) : Buffer.from(value as Uint8Array)).toString('base64url')

function concat(...parts: Array<Uint8Array | ArrayBuffer>): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(Buffer.concat(parts.map((part) => (part instanceof Uint8Array ? part : new Uint8Array(part)))))
}

async function hkdf(secret: Uint8Array | ArrayBuffer, salt: Uint8Array, info: Uint8Array, length: number): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, 'HKDF', false, ['deriveBits'])
  return crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    key,
    length * 8,
  )
}

async function newSender(): Promise<SenderKeys> {
  return {
    keys: (await crypto.subtle.generateKey(P256, true, ['deriveBits'])) as CryptoKeyPair,
    salt: crypto.getRandomValues(new Uint8Array(16)),
  }
}

// `sender` : clés à usage unique, fournies seulement par le test de la RFC.
export async function encryptPayload(payload: string, { p256dh, auth }: PushSubscription, sender?: SenderKeys): Promise<Uint8Array<ArrayBuffer>> {
  const { keys, salt } = sender ?? (await newSender())
  const receiver = fromBase64Url(p256dh)
  const receiverKey = await crypto.subtle.importKey('raw', receiver, P256, false, [])
  const senderPublic = new Uint8Array((await crypto.subtle.exportKey('raw', keys.publicKey)) as ArrayBuffer)
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey } as Parameters<SubtleCrypto['deriveBits']>[0], keys.privateKey, 256)

  const secret = await hkdf(shared, fromBase64Url(auth), concat(encoder.encode('WebPush: info\0'), receiver, senderPublic), 32)
  const contentKey = await hkdf(secret, salt, encoder.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(secret, salt, encoder.encode('Content-Encoding: nonce\0'), 12)

  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt'])
  // 0x02 : dernier (et seul) bloc.
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(encoder.encode(payload), new Uint8Array([2])))
  const recordSize = new Uint8Array(4)
  new DataView(recordSize.buffer).setUint32(0, RECORD_SIZE)
  return concat(salt, recordSize, new Uint8Array([senderPublic.length]), senderPublic, data)
}

export async function createVapidKeys(): Promise<VapidKeys> {
  const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  return {
    publicKey: toBase64Url((await crypto.subtle.exportKey('raw', keys.publicKey)) as ArrayBuffer),
    privateKey: (await crypto.subtle.exportKey('jwk', keys.privateKey)) as JsonWebKey,
  }
}

export async function vapidHeader({ publicKey, privateKey }: VapidKeys, endpoint: string, subject: string, now: Date): Promise<string> {
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(now.getTime() / 1000) + 12 * 3600, // Apple refuse au-delà d'un jour
    sub: subject,
  }
  const content = `${toBase64Url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${toBase64Url(JSON.stringify(claims))}`
  const key = await crypto.subtle.importKey('jwk', privateKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(content))
  return `vapid t=${content}.${toBase64Url(signature)}, k=${publicKey}`
}

// Le Worker n'écrit qu'aux services de notification des navigateurs, jamais à
// une adresse quelconque fournie par le client.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/]

export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false
  const { protocol, hostname, port } = new URL(value)
  return protocol === 'https:' && port === '' && PUSH_HOSTS.some((host) => host.test(hostname))
}

// 'gone' : l'appareil s'est désabonné, il ne faut plus lui écrire.
export async function sendPush(
  subscription: PushSubscription,
  message: object,
  vapid: VapidKeys,
  subject: string,
): Promise<'sent' | 'gone' | 'failed'> {
  try {
    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(vapid, subscription.endpoint, subject, new Date()),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(TTL_SECONDS),
        Urgency: 'normal',
      },
      body: await encryptPayload(JSON.stringify(message), subscription),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    await res.body?.cancel()
    if (res.ok) return 'sent'
    console.error(`[push] ${new URL(subscription.endpoint).hostname} : erreur ${res.status}`)
    return res.status === 404 || res.status === 410 ? 'gone' : 'failed'
  } catch (err) {
    console.error(`[push] ${err instanceof Error ? err.message : String(err)}`)
    return 'failed'
  }
}
