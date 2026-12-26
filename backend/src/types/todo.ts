// backend/src/types/todo.ts
import { z } from 'zod'

const isWebUrl = (value: string): boolean => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol)

export const WebUrl = z.string().trim().max(2000).refine(isWebUrl, 'Adresse web attendue')

export const SaveTodoSchema = z
  .object({
    texte: z.string().trim().min(1).max(300),
    piece: z.string().trim().min(1).max(60),
    lien: WebUrl.nullable(),
  })
  .strict()

export const TodoDoneSchema = z.object({ fait: z.boolean() }).strict()
export const TodoParamsSchema = z.object({ id: z.string().uuid() })

export type SaveTodoDto = z.infer<typeof SaveTodoSchema>
export type TodoDoneDto = z.infer<typeof TodoDoneSchema>
