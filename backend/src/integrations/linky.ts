// backend/src/integrations/linky.ts
//
// Enedis n'ouvre ses API qu'aux entreprises : Conso API (conso.boris.sh), un
// service gratuit et open source, sert d'intermédiaire. Tout fournisseur
// d'électricité convient, les relevés viennent du compteur.
//
// Règles du service, sous peine de blocage par IP : 3 appels par jour au plus,
// jamais de nouvelle tentative automatique.
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector, ExternalEntry } from './types'

const SOURCE = 'Conso API'
const URL_DAILY = 'https://conso.boris.sh/api/consommation_quotidienne'
const MIN_INTERVAL_MS = 6 * 3_600_000

const CredentialsSchema = z.object({ token: z.string().trim().min(1, 'Jeton manquant') }).strict()
type Credentials = z.infer<typeof CredentialsSchema>

const TokenPayloadSchema = z.object({ sub: z.array(z.string().regex(/^\d{14}$/)).min(1) })

const ConsumptionSchema = z.object({
  grandeur: z.array(
    z.object({
      unite: z.string(),
      // v : nombre en texte, null si le relevé manque.
      points: z.array(z.object({ v: z.string().nullable(), d: z.string() })),
    }),
  ),
})

const StateSchema = z.object({ meter: z.string(), fetchedAt: z.string().datetime() })

// Le jeton contient le numéro du compteur (PRM). Lu sans vérifier la signature :
// c'est Conso API qui le fait à chaque appel.
function meterOf(token: string): string {
  try {
    const payload: unknown = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
    return TokenPayloadSchema.parse(payload).sub[0]
  } catch {
    throw appError('Jeton illisible : copie en entier celui que Conso API affiche après ton accord', 422)
  }
}

async function dailyConsumption(token: string, from: string, until: string) {
  const params = new URLSearchParams({ pointId: meterOf(token), dateDebut: from, dateFin: until })
  const res = await externalFetch(`${URL_DAILY}?${params}`, {
    source: SOURCE,
    acceptStatus: [403, 404],
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'linky-daily-sync' },
  })
  if (!res.ok) {
    await res.body?.cancel()
    throw res.status === 403
      ? appError("Conso API bloque l'adresse du serveur, partagée avec d'autres sites : ton jeton n'est pas en cause", 502)
      : appError('Enedis ne trouve aucune mesure : active la collecte de ta consommation dans ton compte Enedis', 422)
  }
  const parsed = ConsumptionSchema.safeParse(await res.json().catch(() => null))
  const readings = parsed.data?.grandeur.find((g) => g.unite === 'Wh')
  if (!readings) throw unexpectedResponse(SOURCE)
  return readings.points
}

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

export const linkyConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify({ token }) {
    const now = Date.now()
    const weekAgo = parisDay.format(now - 7 * 86_400_000)
    await dailyConsumption(token, weekAgo, parisDay.format(now))
    return `Compteur …${meterOf(token).slice(-4)}`
  },

  async sync({ credentials: { token }, since, now, state }) {
    const meter = meterOf(token)
    const previous = StateSchema.safeParse(state)
    if (
      previous.success &&
      previous.data.meter === meter &&
      now.getTime() - Date.parse(previous.data.fetchedAt) < MIN_INTERVAL_MS
    ) {
      return { entries: [] } // Un relevé par jour : rien de neuf à demander.
    }

    // Date de fin exclue : la journée en cours n'est pas encore relevée.
    const points = await dailyConsumption(token, since, parisDay.format(now))
    const entries = points.flatMap(({ v, d }): ExternalEntry[] => {
      const wattHours = v === null || v.trim() === '' ? NaN : Number(v)
      if (!Number.isFinite(wattHours)) return []
      const date = d.slice(0, 10)
      return [
        {
          domain: 'APARTMENT',
          externalId: `electricity:${date}`,
          date,
          metrics: { energyKwh: Math.round(wattHours / 10) / 100 },
          defaults: { activity: 'Électricité', category: 'energy' },
        },
      ]
    })
    return { entries, state: { meter, fetchedAt: now.toISOString() } }
  },
}
