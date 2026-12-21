// frontend/src/services/stats.ts
import { api } from './api'
import type { Streak } from '@/types'

export const statsApi = {
  // `today` = date locale du client : le serveur ne connaît pas le fuseau.
  streak: async (today: string): Promise<Streak> => {
    const { data } = await api.get<{ data: Streak }>('/api/stats/streak', { params: { today } })
    return data.data
  },
}
