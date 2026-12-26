// backend/src/types/furnishing.ts
import { z } from 'zod'
import { WebUrl } from './todo'

const Price = z.number().min(0).max(1_000_000)

export const SaveFurnishingSchema = z
  .object({
    nom: z.string().trim().min(1).max(120),
    type: z.string().trim().min(1).max(60),
    priorite: z.number().int().min(1).max(4).nullable(), // 1 : indispensable, 4 : gadget
    detail: z.string().trim().min(1).max(500).nullable(),
    prixMin: Price.nullable(), // estimation avant achat
    prixMax: Price.nullable(),
    prix: Price.nullable(), // payé ; 0 : offert ou déjà sur place
    date: z.string().date().nullable(),
    lien: WebUrl.nullable(),
    achete: z.boolean(),
  })
  .strict()
  .refine(({ prixMin, prixMax }) => prixMin === null || prixMax === null || prixMin <= prixMax, {
    path: ['prixMax'],
    message: "L'estimation haute doit dépasser l'estimation basse",
  })

export const FurnishingParamsSchema = z.object({ id: z.string().uuid() })

export type SaveFurnishingDto = z.infer<typeof SaveFurnishingSchema>
