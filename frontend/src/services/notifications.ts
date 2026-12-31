// frontend/src/services/notifications.ts
import { api } from './api'

export interface NotificationSettings {
  publicKey: string
  endpoints: string[] // appareils abonnés
}

export const notificationsApi = {
  settings: async (): Promise<NotificationSettings> => {
    const { data } = await api.get<{ data: NotificationSettings }>('/api/notifications')
    return data.data
  },

  // `delivered` : la notification d'essai a été acceptée.
  subscribe: async (subscription: { endpoint: string; p256dh: string; auth: string }): Promise<{ delivered: boolean }> => {
    const { data } = await api.post<{ data: { delivered: boolean } }>('/api/notifications/subscriptions', subscription)
    return data.data
  },

  // Informations déjà lues, sur n'importe quel appareil.
  readIds: async (): Promise<string[]> => {
    const { data } = await api.get<{ data: string[] }>('/api/notifications/read')
    return data.data
  },

  markRead: async (ids: string[]): Promise<void> => {
    await api.post('/api/notifications/read', { ids })
  },

  unsubscribe: async (endpoint: string): Promise<void> => {
    await api.post('/api/notifications/subscriptions/remove', { endpoint })
  },
}
