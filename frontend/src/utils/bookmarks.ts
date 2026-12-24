// frontend/src/utils/bookmarks.ts
import type { Bookmark } from '@/types'

export const BOOKMARK_SORTS = { visits: 'Plus visités', recent: 'Ajoutés récemment', title: 'De A à Z' } as const
export type BookmarkSort = keyof typeof BOOKMARK_SORTS

export function siteOf(url: string): string {
  return new URL(url).host.replace(/^www\./, '')
}

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const byTitle = (a: Bookmark, b: Bookmark): number => (a.title || a.url).localeCompare(b.title || b.url, 'fr')
const COMPARE: Record<BookmarkSort, (a: Bookmark, b: Bookmark) => number> = {
  visits: (a, b) => b.visits - a.visits || b.recentVisits - a.recentVisits || byTitle(a, b),
  recent: (a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? '') || byTitle(a, b),
  title: byTitle,
}

// Tous les mots doivent se trouver dans le titre, l'adresse ou le dossier.
export function findBookmarks(
  bookmarks: Bookmark[],
  { search, folder, sort }: { search: string; folder: string; sort: BookmarkSort },
): Bookmark[] {
  const words = plain(search).split(/\s+/).filter(Boolean)
  return bookmarks
    .filter((b) => !folder || b.folder === folder || b.folder.startsWith(`${folder} / `))
    .filter((b) => {
      const text = plain(`${b.title} ${b.url} ${b.folder}`)
      return words.every((word) => text.includes(word))
    })
    .sort(COMPARE[sort])
}

// Chaque dossier avec ses parents, et le nombre de favoris qu'il contient.
export function foldersOf(bookmarks: Bookmark[]): { path: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const { folder } of bookmarks) {
    const names = folder ? folder.split(' / ') : []
    names.forEach((_, i) => {
      const path = names.slice(0, i + 1).join(' / ')
      counts.set(path, (counts.get(path) ?? 0) + 1)
    })
  }
  return [...counts].map(([path, count]) => ({ path, count })).sort((a, b) => a.path.localeCompare(b.path, 'fr'))
}
