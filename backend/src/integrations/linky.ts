// backend/src/integrations/linky.ts
//
// Enedis n'ouvre ses API qu'aux entreprises : Conso API (conso.boris.sh), un
// service gratuit et open source, sert d'intermédiaire. Il bloque l'adresse IP
// partagée des Workers : un raccourci iOS lit donc les relevés depuis l'iPhone
// et transmet la réponse ici sans la modifier.
//
// Corps attendu : { "releves": <réponse de Conso API> }, en texte ou en objet.
// Les étapes du raccourci sont dans frontend/src/components/domain/LinkySetup.tsx.
import { z } from 'zod'
import { appError } from '../lib/errors'
import type { ExternalEntry, PushConnector } from './types'

const PayloadSchema = z.object({ releves: z.union([z.string(), z.record(z.unknown())]) })

const ConsumptionSchema = z.object({
  grandeur: z.array(
    z.object({
      unite: z.string(),
      // v : nombre en texte, null si le relevé manque.
      points: z.array(z.object({ v: z.string().nullable(), d: z.string().regex(/^\d{4}-\d{2}-\d{2}/) })),
    }),
  ),
})

const FailureSchema = z.object({ status: z.number() })

const FAILURES: Record<number, string> = {
  400: 'Conso API refuse la demande : vérifie les deux dates du raccourci, au format aaaa-MM-jj',
  401: "Conso API refuse le jeton : vérifie l'en-tête Authorization de la première requête du raccourci",
  404: 'Enedis ne trouve aucune mesure : active la collecte de ta consommation dans ton compte Enedis',
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null // page d'erreur HTML, ou variable vide
  }
}

export const linkyConnector: PushConnector = {
  accountLabel: 'iPhone',

  parse(payload) {
    const body = PayloadSchema.safeParse(payload)
    if (!body.success) throw appError('Envoi illisible : le corps doit être du JSON avec un champ releves', 422)
    const { releves } = body.data
    const response = typeof releves === 'string' ? parseJson(releves) : releves

    const consumption = ConsumptionSchema.safeParse(response)
    const readings = consumption.data?.grandeur.find((g) => g.unite === 'Wh')
    if (!readings) {
      const status = FailureSchema.safeParse(response).data?.status
      throw appError(
        FAILURES[status ?? 0] ?? "Le raccourci n'a pas transmis de relevé : Conso API est peut-être en panne",
        422,
      )
    }

    return readings.points.flatMap(({ v, d }): ExternalEntry[] => {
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
  },
}
