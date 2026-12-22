// backend/src/integrations/http.ts
import { appError } from '../lib/errors'

const TIMEOUT_MS = 20_000

export interface ExternalRequest extends RequestInit {
  // Nom affiché dans les messages d'erreur.
  source: string
  // Statuts d'erreur que le connecteur traite lui-même.
  acceptStatus?: number[]
}

// Les messages ne citent ni l'URL ni le corps de la réponse : ils sont stockés
// (lastError) et affichés, et pourraient contenir un identifiant.
export async function externalFetch(url: string, { source, acceptStatus = [], ...init }: ExternalRequest): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw appError(`${source} est injoignable, réessaie plus tard`, 502)
  }
  if (res.ok || acceptStatus.includes(res.status)) return res

  await res.body?.cancel()
  if (res.status === 401 || res.status === 403) {
    throw appError(`${source} refuse la clé : elle est invalide, expirée ou sans les droits requis`, 422)
  }
  if (res.status === 429) {
    throw appError(`${source} limite le nombre d'appels, réessaie plus tard`, 503)
  }
  throw appError(`${source} a répondu avec une erreur ${res.status}`, 502)
}

export function unexpectedResponse(source: string): Error {
  return appError(`Réponse inattendue de ${source} : son API a peut-être changé`, 502)
}
