import { z } from 'zod'
import { CHORE_UNITS } from '../lib/chores'
import { TASK_DOMAINS } from './domainTask'

// « objectif », un pilier « p0 » à « p7 », ou l'une de ses actions « p0-0 » à « p7-7 ».
export const HaradaParamsSchema = z.object({ id: z.string().regex(/^(objectif|p[0-7](-[0-7])?)$/) })

export const LINK_SOURCES = ['action', 'menage', 'travaux', 'ameublement', 'gauthieriche', 'releve', 'seances', 'courses'] as const

export const SaveHaradaCellSchema = z
  .object({
    texte: z.string().trim().min(1).max(120),
    domaine: z.enum(TASK_DOMAINS).nullable().default(null), // d'un pilier
    mode: z.enum(['unique', 'routine']),
    // D'une routine : « 2 fois tous les 3 mois » donne fois 2, nombre 3, unité mois.
    frequence: z
      .object({ fois: z.number().int().min(1).max(50), nombre: z.number().int().min(1).max(365), unite: z.enum(CHORE_UNITS).exclude(['besoin']) })
      .strict()
      .nullable()
      .default(null),
    fait: z.boolean(), // action unique sans tâche liée
    liens: z
      .array(z.object({ source: z.enum(LINK_SOURCES), id: z.string().min(1).max(500), nom: z.string().trim().min(1).max(300) }).strict())
      .max(20),
  })
  .strict()

export type SaveHaradaCellDto = z.infer<typeof SaveHaradaCellSchema>
