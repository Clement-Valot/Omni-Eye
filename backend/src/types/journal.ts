import { z } from 'zod'

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
// Case de la grille Harada, ou tâche d'un domaine.
const TARGET = new RegExp(`^(?:(?:routine|sous-objectif)\\|p[0-7]-[0-7]|(?:action|menage|travaux)\\|${UUID})$`)

const entry = {
  date: z.string().date().refine((date) => date >= '2000-01-01', 'Date trop ancienne'),
  texte: z.string().trim().min(1).max(5000).nullable(),
}

// Une ligne sur une routine vaut une réalisation, commentée ou non. Ailleurs,
// c'est un commentaire.
export const CreateJournalSchema = z
  .object({ cible: z.string().regex(TARGET, 'Tâche inconnue'), ...entry })
  .strict()
  .refine(({ cible, texte }) => texte !== null || cible.startsWith('routine|'), { message: 'Commentaire vide', path: ['texte'] })
export const UpdateJournalSchema = z.object(entry).strict()
export const JournalParamsSchema = z.object({ id: z.string().uuid() })

export type CreateJournalDto = z.infer<typeof CreateJournalSchema>
export type UpdateJournalDto = z.infer<typeof UpdateJournalSchema>
