import { z } from 'zod'
import { isPushEndpoint } from '../lib/webPush'

const Endpoint = z.string().max(2000).refine(isPushEndpoint, 'Service de notification inconnu')
const base64Url = (bytes: number) =>
  z.string().regex(/^[\w-]+$/).refine((value) => Buffer.from(value, 'base64url').length === bytes, 'Clé invalide')

export const SubscribeSchema = z.object({ endpoint: Endpoint, p256dh: base64Url(65), auth: base64Url(16) }).strict()
export const UnsubscribeSchema = z.object({ endpoint: Endpoint }).strict()

export type SubscribeDto = z.infer<typeof SubscribeSchema>
export type UnsubscribeDto = z.infer<typeof UnsubscribeSchema>
