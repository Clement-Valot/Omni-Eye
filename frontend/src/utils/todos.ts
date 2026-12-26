// frontend/src/utils/todos.ts
import type { Todo } from '@/types'

export interface Room {
  piece: string
  todos: Todo[]
}

// Pièces dans l'ordre où elles sont apparues dans la liste.
export function roomsOf(todos: Todo[]): Room[] {
  const rooms = new Map<string, Todo[]>()
  for (const todo of todos) rooms.set(todo.piece, [...(rooms.get(todo.piece) ?? []), todo])
  return [...rooms].map(([piece, items]) => ({ piece, todos: items }))
}

// Adresse saisie sans « https:// ». null : rien de saisi.
export function toLink(value: string): string | null {
  const text = value.trim()
  if (!text) return null
  return /^https?:\/\//i.test(text) ? text : `https://${text}`
}

export const hostOf = (url: string): string => (URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : url)
