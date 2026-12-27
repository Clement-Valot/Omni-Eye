// backend/src/types/sheet.ts
import { z } from 'zod'

const Text = (max: number) => z.string().trim().min(1).max(max).nullable()

export const SaveSheetItemSchema = z
  .object({
    rubrique: z.enum(['bien', 'acces', 'contacts', 'etape1', 'etape2', 'etape3', 'etape4', 'etape5', 'etape6']),
    libelle: z.string().trim().min(1).max(120), // rôle d'un contact, titre d'un événement
    valeur: Text(500), // null : à compléter
    detail: Text(1000),
    telephone: z.string().trim().regex(/^\+?[\d .()-]{3,30}$/, 'Numéro de téléphone attendu').nullable(),
    email: z.string().trim().email().max(200).nullable(),
    date: z.string().date().nullable(),
    picto: z.enum(['visite', 'offre', 'document', 'signature', 'argent', 'cles', 'demarche']).nullable(),
  })
  .strict()

export const SheetParamsSchema = z.object({ id: z.string().uuid() })

export type SaveSheetItemDto = z.infer<typeof SaveSheetItemSchema>
