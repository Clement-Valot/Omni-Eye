import { z } from 'zod'

// « objectif », un pilier « p0 » à « p7 », ou l'une de ses actions « p0-0 » à « p7-7 ».
export const HaradaParamsSchema = z.object({ id: z.string().regex(/^(objectif|p[0-7](-[0-7])?)$/) })

export const LINK_SOURCES = ['action', 'menage', 'travaux', 'ameublement', 'gauthieriche', 'releve', 'seances', 'courses'] as const

export const SaveHaradaCellSchema = z
  .object({
    texte: z.string().trim().min(1).max(120),
    mode: z.enum(['unique', 'routine']),
    fait: z.boolean(), // action unique sans tâche liée
    liens: z
      .array(z.object({ source: z.enum(LINK_SOURCES), id: z.string().min(1).max(500), nom: z.string().trim().min(1).max(300) }).strict())
      .max(20),
  })
  .strict()

export type SaveHaradaCellDto = z.infer<typeof SaveHaradaCellSchema>
