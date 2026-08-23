// frontend/src/services/bankConnections.ts
import { api } from './api'
import type { Aspsp, BankConnection, Entry } from '@/types'

export interface StartAuthorizationInput {
  aspspName: string
  aspspCountry: string
}

export interface SyncResult {
  balances: Entry[]
  transactionsUpserted: number
}

export const bankConnectionsApi = {
  listAspsps: async (country: string): Promise<Aspsp[]> => {
    const { data } = await api.get<{ data: Aspsp[] }>('/api/bank-connections/aspsps', {
      params: { country },
    })
    return data.data
  },

  list: async (): Promise<BankConnection[]> => {
    const { data } = await api.get<{ data: BankConnection[] }>('/api/bank-connections')
    return data.data
  },

  // Retourne l'URL vers laquelle rediriger le navigateur (Enable Banking →
  // banque → retour vers le backend qui redirige enfin vers /finance).
  authorize: async (input: StartAuthorizationInput): Promise<string> => {
    const { data } = await api.post<{ data: { redirectUrl: string } }>(
      '/api/bank-connections/authorize',
      input,
    )
    return data.data.redirectUrl
  },

  sync: async (id: string): Promise<SyncResult> => {
    const { data } = await api.post<{ data: SyncResult }>(`/api/bank-connections/${id}/sync`)
    return data.data
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/bank-connections/${id}`)
  },
}
