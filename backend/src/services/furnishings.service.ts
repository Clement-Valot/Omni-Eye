// backend/src/services/furnishings.service.ts
//
// Meubles, équipement et décoration de l'appartement : achetés ou à acheter.
import type { SaveFurnishingDto } from '../types/furnishing'
import { keyedState } from './keyedState'

export const FURNISHINGS_PROVIDER = 'apartment_furnishings'

export type Furnishing = SaveFurnishingDto & { id: string }

const store = keyedState<SaveFurnishingDto>(FURNISHINGS_PROVIDER, 'Meubles et décoration')

export const furnishingsService = {
  async list(userId: string): Promise<Furnishing[]> {
    return Object.entries(await store.read(userId))
      .map(([id, item]) => ({ id, ...item }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  },

  create: (userId: string, item: SaveFurnishingDto): Promise<void> => store.add(userId, item),
  update: (userId: string, id: string, item: SaveFurnishingDto): Promise<boolean> => store.patch(userId, id, item),
  remove: (userId: string, id: string): Promise<void> => store.remove(userId, id),
}
