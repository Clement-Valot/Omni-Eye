// backend/src/integrations/appleHealth.ts
//
// Apple Health n'a pas d'API web : un raccourci iOS (app Raccourcis, gratuite)
// lit les mesures et les poste ici. FitGo, qui écrit dans Apple Health, arrive
// par ce canal. Activité, sommeil et séances viennent de Garmin, en direct.
//
// Corps attendu : { "poids": "…", "graisse": "…" }, chaque champ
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

const PayloadSchema = z.object({ poids: field, graisse: field })

interface Sample {
  at: string // horodatage complet, pour départager deux mesures du même jour
  day: string // "YYYY-MM-DD", déjà dans le fuseau de l'iPhone
  value: number
}

// Nombre écrit selon la langue de l'iPhone : « 74,2 » ou « 74.2 kg ».
function parseNumber(text: string): number | null {
  const digits = /\d+([.,]\d+)?/.exec(text)?.[0]
  return digits ? Number(digits.replace(',', '.')) : null
}

function parseLine(line: string): Sample | null {
  const [date = '', value = ''] = line.split('|')
  const at = /\d{4}-\d{2}-\d{2}(T[\d:.]+)?/.exec(date)?.[0]
  const parsed = parseNumber(value)
  return at && parsed !== null ? { at, day: at.slice(0, 10), value: parsed } : null
}

function parseSamples(lines: string[]): Sample[] {
  return lines
    .map(parseLine)
    .filter((s): s is Sample => s !== null)
    .sort((a, b) => a.at.localeCompare(b.at))
}

const oneDecimal = (value: number): number => Math.round(value * 10) / 10

export const appleHealthConnector: PushConnector = {
  accountLabel: 'iPhone',

  parse(payload) {
    const parsed = PayloadSchema.safeParse(payload)
    if (!parsed.success) throw appError('Envoi illisible : le corps doit être du JSON avec poids et graisse', 422)

    const { poids, graisse } = parsed.data
    const [weights, fats] = [parseSamples(poids), parseSamples(graisse)]
    // Un raccourci mal réglé doit se voir, pas passer pour une semaine vide.
    if (poids.length + graisse.length > 0 && weights.length + fats.length === 0) {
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

    return [...days].map(
      ([day, metrics]): ExternalEntry => ({ domain: 'HEALTH', externalId: `day:${day}`, date: day, metrics }),
    )
  },
}
