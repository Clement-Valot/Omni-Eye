import { z } from 'zod'
import { WebUrl } from './todo'

const note = {
  titre: z.string().trim().min(1).max(200),
  texte: z.string().trim().min(1).max(10_000).nullable(),
  lien: WebUrl.nullable(),
  date: z.string().date().nullable(), // échéance
}

export const SaveBusinessNoteSchema = z.discriminatedUnion('rubrique', [
  z.object({ rubrique: z.literal('projet'), groupe: z.enum(['idee', 'etude', 'en_cours', 'pause', 'termine']), ...note }).strict(),
  z.object({ rubrique: z.literal('organisation'), groupe: z.enum(['structure', 'demarches', 'banque', 'contrats', 'contacts']), ...note }).strict(),
])
export const BusinessParamsSchema = z.object({ id: z.string().uuid() })

export type SaveBusinessNoteDto = z.infer<typeof SaveBusinessNoteSchema>
