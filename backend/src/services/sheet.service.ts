// backend/src/services/sheet.service.ts
//
// Fiche de l'appartement (le bien, accès, contacts) et événements de son achat.
import type { SaveSheetItemDto } from '../types/sheet'
import { keyedState } from './keyedState'

export const SHEET_PROVIDER = 'apartment_sheet'

interface StoredSheetItem extends SaveSheetItemDto {
  creeLe: string // ordre d'affichage
}

export type SheetItem = StoredSheetItem & { id: string }

const store = keyedState<StoredSheetItem>(SHEET_PROVIDER, "Fiche de l'appartement")

export const sheetService = {
  // Dans l'ordre d'ajout.
  async list(userId: string): Promise<SheetItem[]> {
    return Object.entries(await store.read(userId))
      .map(([id, item]) => ({ id, ...item }))
      .sort((a, b) => a.creeLe.localeCompare(b.creeLe))
  },

  create: (userId: string, item: SaveSheetItemDto): Promise<void> => store.add(userId, { ...item, creeLe: new Date().toISOString() }),
  update: (userId: string, id: string, item: SaveSheetItemDto): Promise<boolean> => store.patch(userId, id, item),
  remove: (userId: string, id: string): Promise<void> => store.remove(userId, id),
}
