import { api } from './api'
import type {
  AgendaFeed,
  Bookmark,
  BookmarkPreview,
  ConnectedIntegration,
  DeviceAuthorization,
  FileProvider,
  Integration,
  IntegrationProvider,
  IntegrationSyncResult,
  TodoList,
  WatchLibrary,
} from '@/types'

export interface ConnectIntegrationInput {
  provider: IntegrationProvider
  credentials: Record<string, string>
}

export const integrationsApi = {
  list: async (): Promise<Integration[]> => {
    const { data } = await api.get<{ data: Integration[] }>('/api/integrations')
    return data.data
  },

  connect: async ({ provider, credentials }: ConnectIntegrationInput): Promise<ConnectedIntegration> => {
    const { data } = await api.put<{ data: ConnectedIntegration }>(`/api/integrations/${provider}`, { credentials })
    return data.data
  },

  authorize: async ({ provider, credentials }: ConnectIntegrationInput): Promise<DeviceAuthorization> => {
    const { data } = await api.post<{ data: DeviceAuthorization }>(`/api/integrations/${provider}/authorize`, { credentials })
    return data.data
  },

  sync: async (provider: IntegrationProvider): Promise<IntegrationSyncResult> => {
    const { data } = await api.post<{ data: IntegrationSyncResult }>(`/api/integrations/${provider}/sync`)
    return data.data
  },

  agenda: async (): Promise<AgendaFeed> => {
    const { data } = await api.get<{ data: AgendaFeed }>('/api/integrations/google_calendar/events')
    return data.data
  },

  todoList: async (): Promise<TodoList | null> => {
    const { data } = await api.get<{ data: TodoList | null }>('/api/integrations/notion/todo')
    return data.data
  },

  watchLibrary: async (): Promise<WatchLibrary | null> => {
    const { data } = await api.get<{ data: WatchLibrary | null }>('/api/integrations/tv_time/library')
    return data.data
  },

  bookmarks: async (): Promise<Bookmark[] | null> => {
    const { data } = await api.get<{ data: Bookmark[] | null }>('/api/integrations/chrome_bookmarks/library')
    return data.data
  },

  // null : le site n'a aucune image à montrer.
  bookmarkPreview: async (url: string): Promise<BookmarkPreview | null> => {
    const res = await api.get<Blob>('/api/integrations/chrome_bookmarks/preview', {
      params: { url },
      responseType: 'blob',
    })
    if (res.status === 204) return null
    return { kind: res.headers['x-preview-kind'] === 'cover' ? 'cover' : 'icon', image: res.data }
  },

  // Un lot de jours ou de commandes déjà lus dans l'export.
  importFile: async (
    provider: FileProvider,
    batch: { items: unknown[]; library?: WatchLibrary },
  ): Promise<IntegrationSyncResult> => {
    const { data } = await api.post<{ data: IntegrationSyncResult }>(`/api/integrations/${provider}/import`, batch)
    return data.data
  },

  remove: async (provider: IntegrationProvider): Promise<void> => {
    await api.delete(`/api/integrations/${provider}`)
  },
}
