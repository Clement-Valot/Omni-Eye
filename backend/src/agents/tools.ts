// backend/src/agents/tools.ts
//
// Outils exposés à Claude. Chacun ne lit que les données de sa page et n'écrit
// que la publication de son agent : aucun ne modifie les entrées.
import { z } from 'zod/v4'
import { agentsService } from '../services/agents.service'
import { entriesService } from '../services/entries.service'
import { goalsService } from '../services/goals.service'
import { TurabdosPublication } from './registry'

const DAY_MS = 86_400_000

export interface AgentTool {
  name: string
  title: string
  description: string
  readOnly: boolean
  input: z.ZodType
  run: (userId: string, input: unknown) => Promise<unknown>
}

// Conserve le lien entre le schéma et le type reçu par run().
function tool<S extends z.ZodType>(
  definition: Omit<AgentTool, 'input' | 'run'> & {
    input: S
    run: (userId: string, input: z.output<S>) => Promise<unknown>
  },
): AgentTool {
  return definition as unknown as AgentTool
}

// Récupération utile à un coach. Le poids et la masse grasse restent à la page Santé.
const RECOVERY_METRICS = [
  'sleepHours',
  'energyLevel',
  'restingHr',
  'maxHr',
  'stress',
  'bodyBatteryMax',
  'bodyBatteryMin',
  'steps',
  'caloriesBurned',
  'intensityMinutes',
] as const

const day = (date: Date): string => date.toISOString().slice(0, 10)

export function parisDay(now: Date): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(now)
}

export const TOOLS: AgentTool[] = [
  tool({
    name: 'turabdos_lire_sport',
    title: 'Lire le sport',
    description:
      "Séances de sport, récupération quotidienne (sommeil en heures, body battery, stress, fréquence cardiaque, pas), objectifs sportifs et dernière publication de Turabdos. À appeler avant toute analyse. Une mesure absente n'a pas été relevée : ce n'est pas un zéro.",
    readOnly: true,
    input: z.strictObject({
      jours: z.number().int().min(1).max(365).default(30).describe("Profondeur d'historique, en jours"),
    }),
    run: async (userId, { jours }) => {
      const today = parisDay(new Date())
      const from = day(new Date(Date.parse(today) - (jours - 1) * DAY_MS))
      const period = { from, to: today, limit: 1000, offset: 0 }
      const [sessions, health, goals, previous] = await Promise.all([
        entriesService.list(userId, { ...period, domain: 'SPORT' }),
        entriesService.list(userId, { ...period, domain: 'HEALTH' }),
        goalsService.list(userId, { domain: 'SPORT', status: 'all' }),
        agentsService.publication(userId, 'turabdos'),
      ])
      return {
        aujourdhui: today,
        depuis: from,
        seances: sessions.data.map((entry) => ({
          date: day(entry.date),
          ...(entry.metrics as Record<string, unknown>),
          ...(entry.notes && { notes: entry.notes }),
        })),
        recuperation: health.data.flatMap((entry) => {
          const metrics = entry.metrics as Record<string, unknown>
          const kept = RECOVERY_METRICS.filter((key) => metrics[key] !== undefined)
          return kept.length === 0
            ? []
            : [{ date: day(entry.date), ...Object.fromEntries(kept.map((key) => [key, metrics[key]])) }]
        }),
        objectifs: goals.map((goal) => ({
          titre: goal.title,
          description: goal.description,
          cible: goal.targetValue,
          actuel: goal.currentValue,
          unite: goal.unit,
          echeance: goal.deadline && day(goal.deadline),
          atteint: goal.isCompleted,
        })),
        dernierePublication: previous,
      }
    },
  }),
  tool({
    name: 'turabdos_publier',
    title: 'Publier le bilan et le programme',
    description:
      "Affiche le bilan et le programme dans la page Sport d'Omni Eye. Remplace toute la publication précédente : pour ne changer que le bilan, renvoyer aussi le programme en cours, lu avec turabdos_lire_sport. Texte simple, sans Markdown.",
    readOnly: false,
    input: TurabdosPublication,
    run: async (userId, publication) => {
      await agentsService.publish(userId, 'turabdos', publication)
      return { publie: true, seances: publication.programme.seances.length }
    },
  }),
]
