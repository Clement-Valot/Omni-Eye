// backend/src/types/stats.ts
import { z } from 'zod'

// `today` vient du client : les dates d'entrée sont des dates calendaires
// locales (colonne DATE), le serveur (UTC) ne peut pas deviner le fuseau.
export const StreakQuerySchema = z.object({
  today: z.string().date(),
})

export type StreakQuery = z.infer<typeof StreakQuerySchema>
