// frontend/src/store/themeStore.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePreference = 'light' | 'dark' | 'system'

// Clé et format partagés avec le script inline d'index.html, qui applique le
// thème AVANT le premier rendu (sinon flash blanc au chargement en sombre).
export const THEME_STORAGE_KEY = 'omni-eye-theme'

// Couleur de la barre d'état mobile = fond du header (surface).
const THEME_COLORS = { light: '#ffffff', dark: '#111827' } as const

const darkQuery = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)')

export function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference === 'system') return darkQuery().matches ? 'dark' : 'light'
  return preference
}

export function applyTheme(preference: ThemePreference): void {
  const resolved = resolveTheme(preference)
  document.documentElement.classList.toggle('dark', resolved === 'dark')
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[resolved])
}

interface ThemeState {
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference) => {
        applyTheme(preference)
        set({ preference })
      },
    }),
    { name: THEME_STORAGE_KEY, version: 1 },
  ),
)

// Suit le réglage de l'OS en direct quand la préférence est « système ».
// Retourne la fonction de désabonnement (appelée par App au démontage).
export function watchSystemTheme(): () => void {
  const query = darkQuery()
  const onChange = (): void => {
    if (useThemeStore.getState().preference === 'system') applyTheme('system')
  }
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
