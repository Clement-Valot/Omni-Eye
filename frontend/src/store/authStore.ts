// frontend/src/store/authStore.ts
import { create } from 'zustand'
import { Session, User } from '@supabase/supabase-js'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'

interface AuthState {
  session: Session | null
  user: User | null
  isLoading: boolean
  // Actions
  setSession: (session: Session | null) => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  initialize: () => Promise<() => void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  isLoading: true,

  setSession: (session) =>
    set({ session, user: session?.user ?? null, isLoading: false }),

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    set({ session: null, user: null })
  },

  initialize: async () => {
    // Hydrate la session depuis le storage Supabase
    const { data } = await supabase.auth.getSession()
    set({
      session: data.session,
      user: data.session?.user ?? null,
      isLoading: false,
    })

    // Abonnement aux changements d'état auth
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Le cache appartient à un compte : jamais montré au suivant.
      const previous = get().user
      if (previous && previous.id !== session?.user.id) queryClient.clear()
      set({ session, user: session?.user ?? null, isLoading: false })
    })

    return () => listener.subscription.unsubscribe()
  },
}))
