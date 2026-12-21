// frontend/src/services/api.ts
import axios from 'axios'
import { supabase } from '@/lib/supabase'

// Front et API servis par le même Worker Cloudflare : chemins relatifs
// (/api/...). En dev, Vite proxifie /api vers `wrangler dev` (vite.config.ts).
export const api = axios.create({
  headers: { 'Content-Type': 'application/json' },
})

// Injecte le JWT Supabase dans chaque requête
api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Normalise les erreurs Axios en Error typée avec .status
api.interceptors.response.use(
  (res) => res,
  (err: unknown) => {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 0
      const body = err.response?.data as
        | { error?: string; details?: Record<string, string[] | undefined> }
        | undefined
      // 422 : on remonte le détail par champ (ex. « durationMin: Number must be
      // greater than 0 ») plutôt qu'un « Validation error » inexploitable.
      const details = Object.values(body?.details ?? {})
        .flatMap((messages) => messages ?? [])
        .join(' · ')
      const message: string =
        status === 422 && details
          ? `Données invalides : ${details}`
          : (body?.error ?? err.message)
      const normalized = new Error(message) as Error & { status: number }
      normalized.status = status
      return Promise.reject(normalized)
    }
    return Promise.reject(err)
  },
)
