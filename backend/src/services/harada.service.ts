// backend/src/services/harada.service.ts
//
// Grille Harada : un objectif, huit piliers, huit actions par pilier. Un pilier
// apparaît deux fois sur la grille mais n'est enregistré qu'une fois.
import type { SaveHaradaCellDto } from '../types/harada'
import { journalService } from './journal.service'
import { keyedState } from './keyedState'

export const HARADA_PROVIDER = 'harada_grid'
const store = keyedState<SaveHaradaCellDto>(HARADA_PROVIDER, 'Grille Harada')

export const haradaService = {
  read: (userId: string): Promise<Record<string, SaveHaradaCellDto>> => store.read(userId),
  save: (userId: string, id: string, cell: SaveHaradaCellDto): Promise<void> => store.merge(userId, { [id]: cell }),
  async clear(userId: string, id: string): Promise<void> {
    await store.remove(userId, id)
    await journalService.removeTargets(userId, [`routine|${id}`, `sous-objectif|${id}`])
  },
}
