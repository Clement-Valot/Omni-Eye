// backend/src/types/integration.ts
import { z } from 'zod'

// La forme des identifiants dépend du connecteur : validée dans le service.
export const ConnectIntegrationSchema = z.object({ credentials: z.record(z.string()) })

export type ConnectIntegrationDto = z.infer<typeof ConnectIntegrationSchema>
