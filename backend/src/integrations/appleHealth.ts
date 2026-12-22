// backend/src/integrations/appleHealth.ts
//
// Apple Health n'a pas d'API web : un raccourci iOS (app Raccourcis, gratuite)
// lit les mesures et les poste ici. FitGo, qui écrit dans Apple Health, arrive
// par ce canal. Sport et sommeil viennent de Garmin, en direct.
//
// Corps attendu : { "poids": "…", "graisse": "…", "pas": "…" }, chaque champ
// contenant une ligne « date ISO 8601|valeur » par mesure. Les étapes du
// raccourci sont dans frontend/src/components/domain/AppleHealthSetup.tsx.
import { z } from 'zod'
import { appError } from '../lib/errors'
import type { ExternalEntry, PushConnector } from './types'

// Raccourcis envoie une liste comme un texte à plusieurs lignes ou comme un
// tableau, selon la façon dont la variable est posée.
const field = z
  .union([z.string(), z.array(z.string())])
  .nullish()
  .transform((value) => [value ?? []].flat().flatMap((text) => text.split(/\r?\n/)).filter((line) => line.trim()))

const PayloadSchema = z.object({ poids: field, graisse: field, pas: field })

interface Sample {
  at: string // horodatage complet, pour départager deux mesures du même jour
  day: string // "YYYY-MM-DD", déjà dans le fuseau de l'iPhone
  value: number
}

// Nombre écrit selon la langue de l'iPhone. « 8,123 » est ambigu : des milliers
// pour un compteur de pas, des décimales pour une pesée.
function parseNumber(text: string, isCount: boolean): number | null {
  const digits = /\d[\d.,\s]*/.exec(text)?.[0].replace(/\s/g, '').replace(/[.,]$/, '')
  if (!digits) return null
  const plain = isCount && /^\d{1,3}([.,]\d{3})+$/.test(digits) ? digits.replace(/[.,]/g, '') : digits.replace(',', '.')
  const value = Number(plain)
  return Number.isFinite(value) ? value : null
}

function parseLine(line: string, isCount: boolean): Sample | null {
  const [date = '', value = ''] = line.split('|')
  const at = /\d{4}-\d{2}-\d{2}(T[\d:.]+)?/.exec(date)?.[0]
  const parsed = parseNumber(value, isCount)
  return at && parsed !== null ? { at, day: at.slice(0, 10), value: parsed } : null
}

function parseSamples(lines: string[], isCount = false): Sample[] {
  return lines
    .map((line) => parseLine(line, isCount))
    .filter((s): s is Sample => s !== null)
    .sort((a, b) => a.at.localeCompare(b.at))
}

const oneDecimal = (value: number): number => Math.round(value * 10) / 10

export const appleHealthConnector: PushConnector = {
  accountLabel: 'iPhone',

  parse(payload) {
    const parsed = PayloadSchema.safeParse(payload)
    if (!parsed.success) throw appError('Envoi illisible : le corps doit être du JSON avec poids, graisse et pas', 422)

    const { poids, graisse, pas } = parsed.data
    const lines = [...poids, ...graisse, ...pas]
    const [weights, fats, steps] = [parseSamples(poids), parseSamples(graisse), parseSamples(pas, true)]
    // Un raccourci mal réglé doit se voir, pas passer pour une semaine vide.
    if (lines.length > 0 && weights.length + fats.length + steps.length === 0) {
      throw appError('Aucune mesure lisible : chaque ligne doit être « date ISO 8601|valeur »', 422)
    }

    const days = new Map<string, Record<string, number>>()
    const at = (day: string): Record<string, number> => {
      const metrics = days.get(day) ?? {}
      days.set(day, metrics)
      return metrics
    }

    // Échantillons triés : la dernière pesée du jour l'emporte.
    for (const { day, value } of weights) at(day).weightKg = oneDecimal(value)
    // Santé stocke une fraction : 0,184 vaut 18,4 %.
    for (const { day, value } of fats) at(day).bodyFatPct = oneDecimal(value <= 1 ? value * 100 : value)

    // « Les 7 derniers jours » partent de l'heure courante : le premier jour est
    // tronqué et écraserait un total complet déjà reçu.
    const firstDay = steps[0]?.day
    const complete = steps.filter((s) => s.day !== firstDay)
    for (const { day, value } of complete.length > 0 ? complete : steps) {
      at(day).steps = (at(day).steps ?? 0) + value
    }

    return [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([day, metrics]): ExternalEntry => ({
          domain: 'HEALTH',
          externalId: `day:${day}`,
          date: day,
          metrics: metrics.steps === undefined ? metrics : { ...metrics, steps: Math.round(metrics.steps) },
        }),
      )
  },
}
