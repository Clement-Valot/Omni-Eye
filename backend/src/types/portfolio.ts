import { z } from 'zod'

const PositionSchema = z
  .object({
    placement: z.string().trim().min(1).max(60),
    valeur: z.string().trim().min(1).max(80),
    // Symbole Yahoo Finance : « MC.PA », « NVDA ».
    symbole: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9.\-]{0,14}$/, 'Symbole invalide'),
    nombre: z.number().positive().finite(),
    prixAchat: z.number().positive().finite(), // en euros, par action
    // Facultative : sans elle, la ligne est supposée détenue depuis le début de la courbe.
    dateAchat: z.string().date().optional(),
  })
  .strict()

export const SavePortfolioSchema = z.object({ positions: z.array(PositionSchema).max(30) }).strict()

export type Position = z.infer<typeof PositionSchema>
export type SavePortfolioDto = z.infer<typeof SavePortfolioSchema>
