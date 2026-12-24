import { useQuery } from '@tanstack/react-query'
import { integrationsApi } from '@/services/integrations'

export function useBookmarks() {
  return useQuery({ queryKey: ['integrations', 'bookmarks'], queryFn: integrationsApi.bookmarks })
}

// Hors de la clé « integrations » : une synchro ne recharge pas les images.
export function useBookmarkPreview(url: string) {
  return useQuery({
    queryKey: ['bookmark-preview', url],
    queryFn: () => integrationsApi.bookmarkPreview(url),
    staleTime: Infinity,
    retry: false,
  })
}
