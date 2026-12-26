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

// Forme commune aux agents qui proposent des actions, cochées étape par
// étape, puis archivées avec un commentaire (services/agents.service.ts).
const AgentAction = z.strictObject({
  titre: text(120).describe("Ce qu'il faut faire, verbe en tête. Différent des actions déjà terminées."),
  echeance: day.optional().describe('Date limite, AAAA-MM-JJ, seulement si elle est réelle'),
  etapes: z.array(text(200)).min(1).max(10).describe('Une étape par ligne, cochée une à une'),
  commentaire: text(1500).optional().describe('Pourquoi, chiffres et sources, repliés. Rester bref.'),
})

// z.object et non strictObject : les mots-clés et exclusions d'une ancienne
// publication, que l'agent peut renvoyer, sont ignorés au lieu d'être refusés.
const BudgetPlan = z.object({
  devise: currency,
  categories: z
    .array(
      z.object({
        nom: text(60).describe("Nom exact d'une catégorie de l'utilisateur, lue dans `categories`"),
        plafondMensuel: amount,
      }),
    )
    .min(1)
    .max(20),
})

export const GauthierichePublication = z.strictObject({
  actions: z
    .array(AgentAction)
    .max(10)
    .describe('Par ordre de priorité. Une action terminée est archivée par Omni Eye : ne pas la renvoyer.'),
  budget: BudgetPlan.optional().describe("Plafonds mensuels. L'utilisateur classe lui-même ses dépenses ; Omni Eye calcule les montants."),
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
        .max(3)
        .describe('Seul « Équilibré » est affiché, en courbe : ne donner que celui-là'),
    })
    .optional()
    .describe('Omni Eye calcule lui-même les montants : ne donner que les hypothèses'),
})

const SellThresholdSchema = z.strictObject({
  symbole: text(15).describe('Symbole exact lu dans `bourse.lignes`'),
  sens: z
    .enum(['baisse', 'hausse'])
    .describe('baisse : vendre si le cours passe sous le prix, pour garder un gain ou limiter une perte. hausse : vendre si le cours atteint le prix.'),
  prix: z.number().positive().max(1_000_000).describe('En euros par action, comme `cours`'),
  justification: text(600).describe("Faits récents, datés et chiffrés, qui expliquent ce niveau. Dire s'il n'y a pas de gain à protéger."),
  sources: z
    .array(z.strictObject({ titre: text(120), url: z.url({ protocol: /^https$/ }).max(500) }))
    .min(1)
    .max(4)
    .describe('Pages réellement lues'),
})

export type SellThreshold = z.infer<typeof SellThresholdSchema>

export const ThresholdsPublication = z.strictObject({
  seuils: z.array(SellThresholdSchema).min(1).max(30).describe('Un seul seuil par action'),
})

export const AGENTS = {
  turabdos: { name: 'Turabdos', publication: TurabdosPublication },
  gauthieriche: { name: 'Gauthiériche', publication: GauthierichePublication },
} as const

export type AgentId = keyof typeof AGENTS

export function isAgentId(value: string): value is AgentId {
  return Object.hasOwn(AGENTS, value)
}
