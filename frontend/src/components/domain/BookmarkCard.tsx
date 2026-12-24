// frontend/src/components/domain/BookmarkCard.tsx
import { useEffect, useState } from 'react'
import { useBookmarkPreview } from '@/hooks/useBookmarks'
import type { Bookmark } from '@/types'
import { siteOf } from '@/utils/bookmarks'
import { formatDay } from '@/utils/date'

// Teinte stable par site, pour reconnaître une case sans image.
function hueOf(site: string): number {
  return [...site].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 0)
}

function Preview({ url, site }: { url: string; site: string }) {
  const { data } = useBookmarkPreview(url)
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    const objectUrl = URL.createObjectURL(data.image)
    setSrc(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
      setSrc(null)
    }
  }, [data])

  // Image illisible par le navigateur : la case garde l'initiale du site.
  const image = { src: src ?? '', alt: '', onError: () => setSrc(null) }
  return (
    <div
      className="flex aspect-[1200/630] items-center justify-center overflow-hidden"
      style={{ backgroundColor: `hsl(${hueOf(site)} 45% 42%)` }}
    >
      {src && data?.kind === 'cover' && <img {...image} className="h-full w-full object-cover" />}
      {src && data?.kind === 'icon' && <img {...image} className="h-14 w-14 rounded-xl bg-white object-contain p-1.5" />}
      {!src && (
        <span aria-hidden="true" className="text-4xl font-bold uppercase text-white">
          {site[0]}
        </span>
      )}
    </div>
  )
}

export function BookmarkCard({ bookmark }: { bookmark: Bookmark }) {
  const { url, title, folder, visits, recentVisits, lastVisit } = bookmark
  const site = siteOf(url)
  const detail = lastVisit
    ? `${recentVisits} sur 30 jours, dernière visite le ${formatDay(lastVisit)}`
    : 'Aucune visite connue'

  return (
    <li>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="flex h-full flex-col overflow-hidden rounded-xl bg-surface shadow-sm ring-1 ring-gray-100 transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Preview url={url} site={site} />
        <div className="flex flex-1 flex-col gap-1 p-3">
          <p className="line-clamp-2 break-words text-sm font-medium text-gray-900">{title || site}</p>
          <p className="truncate text-xs text-gray-500">{site}</p>
          <p className="mt-auto pt-1 text-xs font-semibold text-gray-700" title={detail}>
            {visits.toLocaleString('fr-FR')} {visits > 1 ? 'visites' : 'visite'}
          </p>
          {folder && <p className="truncate text-xs text-gray-400">{folder}</p>}
        </div>
      </a>
    </li>
  )
}
