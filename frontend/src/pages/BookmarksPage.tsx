// frontend/src/pages/BookmarksPage.tsx
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookmarkCard } from '@/components/domain/BookmarkCard'
import { useBookmarks } from '@/hooks/useBookmarks'
import { BOOKMARK_SORTS, findBookmarks, foldersOf, type BookmarkSort } from '@/utils/bookmarks'

const PAGE_SIZE = 24

export function BookmarksPage() {
  const { data: bookmarks, isLoading, isError } = useBookmarks()
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState('')
  const [sort, setSort] = useState<BookmarkSort>('visits')
  const [limit, setLimit] = useState(PAGE_SIZE)

  // La saisie reste fluide avec des milliers de favoris.
  const query = useDeferredValue(search)
  const folders = useMemo(() => foldersOf(bookmarks ?? []), [bookmarks])
  const found = useMemo(() => findBookmarks(bookmarks ?? [], { search: query, folder, sort }), [bookmarks, query, folder, sort])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🔖 Favoris</h1>
        <p className="mt-1 text-sm text-gray-500">Tes sites enregistrés dans Chrome, les plus visités d'abord.</p>
      </div>

      {isLoading && <div className="h-40 animate-pulse rounded-xl bg-gray-100" />}
      {isError && (
        <p role="alert" className="text-sm text-red-600">
          Impossible de charger tes favoris. Réessaie plus tard.
        </p>
      )}
      {bookmarks === null && (
        <div className="rounded-xl bg-surface p-6 text-sm text-gray-600 shadow-sm ring-1 ring-gray-100">
          <p>Aucun favori reçu pour l'instant. Installe l'extension Chrome depuis un ordinateur.</p>
          <Link to="/integrations" className="mt-3 inline-block font-medium text-brand-700 underline">
            Ouvrir les connexions
          </Link>
        </div>
      )}

      {bookmarks && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              aria-label="Rechercher un favori"
              placeholder="Rechercher par mot-clé"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setLimit(PAGE_SIZE)
              }}
              className="w-full min-w-0 flex-1 form-field"
            />
            <select
              aria-label="Dossier"
              value={folder}
              onChange={(e) => {
                setFolder(e.target.value)
                setLimit(PAGE_SIZE)
              }}
              className="w-full min-w-0 form-field sm:w-56"
            >
              <option value="">Tous les dossiers</option>
              {folders.map(({ path, count }) => (
                <option key={path} value={path}>
                  {path} ({count})
                </option>
              ))}
            </select>
            <select
              aria-label="Trier par"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as BookmarkSort)
                setLimit(PAGE_SIZE)
              }}
              className="w-full form-field sm:w-48"
            >
              {(Object.keys(BOOKMARK_SORTS) as BookmarkSort[]).map((key) => (
                <option key={key} value={key}>
                  {BOOKMARK_SORTS[key]}
                </option>
              ))}
            </select>
          </div>

          <p role="status" className="text-sm text-gray-500">
            {found.length.toLocaleString('fr-FR')} {found.length > 1 ? 'favoris' : 'favori'}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {found.slice(0, limit).map((bookmark, i) => (
              // La même adresse peut être rangée dans deux dossiers.
              <BookmarkCard key={`${bookmark.url} ${bookmark.folder} ${i}`} bookmark={bookmark} />
            ))}
          </ul>
          {found.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((value) => value + PAGE_SIZE)}
              className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
            >
              Afficher plus
            </button>
          )}
        </>
      )}
    </div>
  )
}
