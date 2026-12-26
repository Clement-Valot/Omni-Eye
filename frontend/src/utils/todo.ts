// frontend/src/utils/todo.ts
import type { TodoItem } from '@/types'

// Ce qui reste à faire : une ligne cochée disparaît avec tout son contenu.
export function remainingTodo(items: TodoItem[]): TodoItem[] {
  return items.filter(({ fait }) => !fait).map((item) => ({ ...item, enfants: remainingTodo(item.enfants) }))
}

// Une ligne qui en regroupe d'autres (pièce, chantier) ne compte pas elle-même.
export function countTodo(items: TodoItem[]): number {
  return items.reduce((sum, { enfants }) => sum + (enfants.length > 0 ? countTodo(enfants) : 1), 0)
}
