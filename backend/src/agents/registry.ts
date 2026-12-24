// backend/src/agents/registry.ts
//
// Agents IA. Ils vivent dans Claude (un projet par agent) ; Omni Eye leur
// fournit des données par le connecteur (routes/mcp.ts) et affiche ce qu'ils
// publient. Un agent = un schéma de publication ici + ses outils dans tools.ts.
import { z } from 'zod/v4'

const text = (max: number) => z.string().trim().min(1).max(max)

// zod/v4 et non zod : z.toJSONSchema() décrit les outils à Claude avec les
// mêmes schémas que ceux qui valident.
export const TurabdosPublication = z.strictObject({
  seances: z
    .array(
      z.strictObject({
        date: z.iso.date().describe('Jour prévu, AAAA-MM-JJ'),
        titre: text(120),
        dureeMin: z.number().int().min(1).max(600),
        intensite: z.enum(['low', 'medium', 'high']),
        blocs: z
          .array(
            z.strictObject({
              nom: text(120).describe("Nom de l'exercice, ou « Échauffement », « Retour au calme »"),
              series: z
                .array(text(200))
                .min(1)
                .max(30)
                .describe(
                  "Une ligne par série, cochée une à une : pour 3 x 6 à 60 kg, trois lignes « 60 kg x 6 ». Les séries de montée ont aussi leur ligne. À l'échauffement, une ligne par mouvement.",
                ),
              consigne: text(400).optional().describe('Technique, repos, solution de rechange'),
            }),
          )
          .min(1)
          .max(20)
          .describe("Dans l'ordre de la séance, échauffement et retour au calme compris"),
        commentaire: text(1500)
          .optional()
          .describe('Bilan et conseils liés à cette séance, repliés sous le programme. Rester bref.'),
      }),
    )
    .min(1)
    .max(28)
    .describe('Séances à venir. Une séance terminée est archivée par Omni Eye : ne pas la renvoyer.'),
})

const day = z.iso.date()
const currency = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .default('EUR')
const amount = z.number().min(0).max(100_000_000)

// Forme commune aux agents qui proposent des actions : une seule est affichée,
// cochée étape par étape, puis archivée avec un commentaire (services/agents.service.ts).
const AgentAction = z.strictObject({
  titre: text(120).describe("Ce qu'il faut faire, verbe en tête. Différent des actions déjà terminées."),
  echeance: day.optional().describe('Date limite, AAAA-MM-JJ, seulement si elle est réelle'),
  etapes: z.array(text(200)).min(1).max(10).describe('Une étape par ligne, cochée une à une'),
  commentaire: text(1500).optional().describe('Pourquoi, chiffres et sources, repliés. Rester bref.'),
})

export const BudgetPlan = z.strictObject({
  devise: currency,
  categories: z
    .array(
      z.strictObject({
        nom: text(60),
        plafondMensuel: amount,
        motsCles: z
          .array(text(60).min(3))
          .max(60)
          .describe(
            "Fragments des libellés bancaires de cette catégorie, sans tenir compte des majuscules ni des accents. La première catégorie qui correspond l'emporte.",
          ),
      }),
    )
    .min(1)
    .max(20),
  exclusions: z
    .array(text(60).min(3))
    .max(60)
    .default([])
    .describe('Fragments des libellés à ne pas compter : virements entre ses propres comptes, épargne'),
})
export type BudgetPlan = z.output<typeof BudgetPlan>

export const GauthierichePublication = z.strictObject({
  actions: z
    .array(AgentAction)
    .max(10)
    .describe('Par ordre de priorité. Une action terminée est archivée par Omni Eye : ne pas la renvoyer.'),
  budget: BudgetPlan.optional().describe('Omni Eye calcule lui-même les dépenses du mois par catégorie'),
  projection: z
    .strictObject({
      devise: currency,
      capitalDepart: amount,
      annees: z.number().int().min(1).max(50),
      scenarios: z
        .array(
          z.strictObject({
            nom: text(60),
            versementMensuel: amount,
            rendementAnnuelPct: z.number().min(-20).max(20).describe('Net de frais, en pourcentage'),
            hypothese: text(300).describe('Origine du rendement retenu et risque de perte'),
          }),
        )
        .min(1)
        .max(3),
    })
    .optional()
    .describe('Omni Eye calcule lui-même les montants : ne donner que les hypothèses'),
})

export const AGENTS = {
  turabdos: { name: 'Turabdos', publication: TurabdosPublication },
  gauthieriche: { name: 'Gauthiériche', publication: GauthierichePublication },
} as const

export type AgentId = keyof typeof AGENTS

export function isAgentId(value: string): value is AgentId {
  return Object.hasOwn(AGENTS, value)
}
