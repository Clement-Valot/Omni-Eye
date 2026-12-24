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
  bilan: z
    .strictObject({
      resume: text(1500).describe('Analyse des derniers entraînements et de la récupération, en texte simple'),
      points: z.array(text(300)).max(6).describe('Conseils concrets, un par ligne'),
    })
    .describe('Bilan affiché en haut de la page Sport'),
  programme: z
    .strictObject({
      objectif: text(300).describe("Objectif visé et son échéance, s'il y en a une"),
      seances: z
        .array(
          z.strictObject({
            date: z.iso.date().describe('Jour prévu, AAAA-MM-JJ'),
            titre: text(120),
            dureeMin: z.number().int().min(1).max(600),
            intensite: z.enum(['low', 'medium', 'high']),
            details: text(1000).describe('Échauffement, contenu, allures ou charges, retour au calme'),
          }),
        )
        .max(28),
    })
    .describe('Prochaines séances'),
})

export const AGENTS = {
  turabdos: { name: 'Turabdos', publication: TurabdosPublication },
} as const

export type AgentId = keyof typeof AGENTS

export function isAgentId(value: string): value is AgentId {
  return Object.hasOwn(AGENTS, value)
}
