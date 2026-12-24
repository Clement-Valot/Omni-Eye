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

export const AGENTS = {
  turabdos: { name: 'Turabdos', publication: TurabdosPublication },
} as const

export type AgentId = keyof typeof AGENTS

export function isAgentId(value: string): value is AgentId {
  return Object.hasOwn(AGENTS, value)
}
