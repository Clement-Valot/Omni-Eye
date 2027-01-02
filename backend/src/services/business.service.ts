// backend/src/services/business.service.ts
//
// Domaine Business et Projets : idées et projets, et fiches de l'organisation.
import type { SaveBusinessNoteDto } from '../types/business'
import { keyedState } from './keyedState'

export const BUSINESS_PROVIDER = 'business_notes'
type StoredNote = SaveBusinessNoteDto & { creeLe: string }
const store = keyedState<StoredNote>(BUSINESS_PROVIDER, 'Business et projets')

export const businessService = {
  // La dernière ajoutée d'abord.
  async list(userId: string): Promise<(StoredNote & { id: string })[]> {
    return Object.entries(await store.read(userId))
      .map(([id, note]) => ({ id, ...note }))
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
  },

  create: (userId: string, note: SaveBusinessNoteDto): Promise<void> => store.add(userId, { ...note, creeLe: new Date().toISOString() }),
  update: (userId: string, id: string, note: SaveBusinessNoteDto): Promise<boolean> => store.patch(userId, id, note),
  remove: (userId: string, id: string): Promise<void> => store.remove(userId, id),
}
