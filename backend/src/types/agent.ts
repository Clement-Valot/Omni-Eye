// backend/src/types/agent.ts
import { z } from 'zod'

export const FinishActionSchema = z
  .object({
    titre: z.string().trim().min(1).max(120),
    echeance: z.string().date().optional(),
    etapes: z
      .array(z.object({ texte: z.string().min(1).max(200), fait: z.boolean() }).strict())
      .min(1)
      .max(10),
    commentaire: z.string().trim().min(1).max(2000).optional(),
    date: z.string().date(),
  })
  .strict()

export type FinishActionDto = z.infer<typeof FinishActionSchema>
export type FinishedAction = FinishActionDto & { id: string }
