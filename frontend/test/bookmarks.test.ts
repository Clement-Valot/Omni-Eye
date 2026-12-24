import { describe, expect, it } from 'vitest'
import type { Bookmark } from '@/types'
import { findBookmarks, foldersOf } from '@/utils/bookmarks'

const make = (title: string, folder: string, visits: number, addedAt: string): Bookmark => ({
  url: `https://${title.toLowerCase().replace(/\W/g, '')}.fr/`,
  title,
  folder,
  addedAt,
  visits,
  recentVisits: 0,
  lastVisit: null,
})
const bookmarks = [
  make('Crêpes', 'Barre / Recettes', 2, '2026-01-01'),
  make('Banque', 'Barre', 40, '2025-01-01'),
  make('Atelier vélo', 'Recettes', 0, '2026-06-01'),
]
const titles = (options: Partial<Parameters<typeof findBookmarks>[1]>) =>
  findBookmarks(bookmarks, { search: '', folder: '', sort: 'visits', ...options }).map((b) => b.title)

describe('favoris', () => {
  it('trie, et cherche tous les mots sans tenir compte des accents', () => {
    expect(titles({})).toEqual(['Banque', 'Crêpes', 'Atelier vélo'])
    expect(titles({ sort: 'recent' })).toEqual(['Atelier vélo', 'Crêpes', 'Banque'])
    expect(titles({ search: 'RECETTES crepe' })).toEqual(['Crêpes'])
  })

  it('un dossier contient ses sous-dossiers, pas son homonyme', () => {
    expect(titles({ folder: 'Barre' })).toEqual(['Banque', 'Crêpes'])
    expect(titles({ folder: 'Recettes' })).toEqual(['Atelier vélo'])
    expect(foldersOf(bookmarks)).toEqual([
      { path: 'Barre', count: 2 },
      { path: 'Barre / Recettes', count: 1 },
      { path: 'Recettes', count: 1 },
    ])
  })
})
