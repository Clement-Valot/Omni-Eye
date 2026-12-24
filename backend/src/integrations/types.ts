// backend/src/integrations/types.ts
//
// Contrat d'un connecteur. Un connecteur ne touche ni à la base ni aux
// identifiants stockés : il reçoit des identifiants en clair et rend des
// entrées à écrire. Le stockage, le dédoublonnage et les erreurs sont gérés
// une seule fois, dans services/integrations.service.ts.
import type { z } from 'zod'
import type { Domain } from '../types/entry'

export interface ExternalEntry {
  domain: Domain
  // Stable d'une synchro à l'autre : c'est la clé de dédoublonnage.
  externalId: string
  date: string // "YYYY-MM-DD"
  // Mesures de la source : rafraîchies à chaque synchro.
  metrics: Record<string, unknown>
  // Valeurs posées à la création seulement : une correction manuelle est conservée.
  defaults?: Record<string, unknown>
}

export interface SyncContext<C> {
  credentials: C
  // Début de la fenêtre à relire, "YYYY-MM-DD".
  since: string
  now: Date
  // Curseur rendu par la synchro précédente, null à la première.
  state: unknown
  // Remplace les identifiants stockés : jetons OAuth renouvelés en cours de synchro.
  saveCredentials(credentials: C): Promise<void>
}

export interface SyncOutput {
  entries: ExternalEntry[]
  // undefined : curseur inchangé.
  state?: unknown
}

// Autorisation à valider sur le site de la source (OAuth, « device flow »).
export interface DeviceAuthorization {
  deviceCode: string
  userCode: string
  verificationUrl: string
  expiresInSeconds: number
}

export interface Connector<C> {
  credentialsSchema: z.ZodType<C>
  // Sources OAuth : ouvre la demande d'accès, puis échange le code validé
  // contre les jetons à stocker.
  authorize?(credentials: unknown): Promise<DeviceAuthorization>
  exchange?(credentials: C): Promise<C>
  // Vérifie les identifiants auprès de la source et rend le nom du compte.
  verify(credentials: C): Promise<string>
  sync(context: SyncContext<C>): Promise<SyncOutput>
}

// Source qui envoie elle-même ses données (POST /:provider/ingest) au lieu
// d'être relue : pas d'identifiants, mais un jeton d'envoi créé à la connexion.
export interface PushConnector {
  accountLabel: string
  // Contenu gardé à côté des entrées (integrations.state), relu par l'interface.
  parseLibrary?(payload: unknown): unknown
  parse(payload: unknown): ExternalEntry[]
  // Source dont les données restent dans integrations.state : fusionne l'envoi
  // avec le contenu déjà gardé.
  mergeState?(previous: unknown, payload: unknown, now: Date): unknown
}
