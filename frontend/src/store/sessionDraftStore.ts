// frontend/src/store/sessionDraftStore.ts
//
// Séance ou action d'agent en cours : gardée dans l'appareil pour cocher sans réseau et survivre
// à une fermeture de l'application. Enregistrée en base à la fin de la séance.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface SessionDraft {
  checked: string[] // clés de setKeys()
  comment: string
  durationMin: string
}

interface SessionDraftState {
  drafts: Record<string, Partial<SessionDraft>>
  update: (session: string, change: Partial<SessionDraft>) => void
  discard: (session: string) => void
}

export const useSessionDraftStore = create<SessionDraftState>()(
  persist(
    (set) => ({
      drafts: {},
      update: (session, change) =>
        set(({ drafts }) => ({ drafts: { ...drafts, [session]: { ...drafts[session], ...change } } })),
      discard: (session) =>
        set(({ drafts }) => ({
          drafts: Object.fromEntries(Object.entries(drafts).filter(([key]) => key !== session)),
        })),
    }),
    { name: 'omni-eye-seance' },
  ),
)
