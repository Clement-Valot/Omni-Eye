// backend/src/types/bankConnection.ts
import { z } from 'zod'

export const StartAuthorizationSchema = z.object({
  aspspName: z.string().min(1),
  aspspCountry: z.string().length(2), // ISO 3166 alpha-2, ex: "FR"
})

export type StartAuthorizationDto = z.infer<typeof StartAuthorizationSchema>
