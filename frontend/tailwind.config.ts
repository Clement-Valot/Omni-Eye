import type { Config } from 'tailwindcss'
import colors from 'tailwindcss/colors'
import plugin from 'tailwindcss/plugin'

// ── Thème clair / sombre par variables CSS ───────────────────────────────────
// Chaque teinte utilisée par l'app est exposée en variables `--c-<teinte>-<nuance>`
// (canaux RGB, pour garder les modificateurs d'opacité `bg-gray-900/50`). Le
// mode sombre (classe `.dark` sur <html>) ne fait que réassigner ces variables :
// les composants gardent leurs classes habituelles (`bg-surface text-gray-900`),
// sans variante `dark:` à maintenir sur chaque élément. Cf. ADR 003.
// Le revers : `gray-900` signifie « texte principal », plus « gris très foncé ».
// Pour une couleur qui ne doit PAS s'inverser, utiliser `dark:` explicitement.

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] as const
type Shade = (typeof SHADES)[number]
type Palette = Record<Shade, string>

const brand: Palette = {
  50: '#f0f9ff',
  100: '#e0f2fe',
  200: '#bae6fd',
  300: '#7dd3fc',
  400: '#38bdf8',
  500: '#0ea5e9',
  600: '#0284c7',
  700: '#0369a1',
  800: '#075985',
  900: '#0c4a6e',
  950: '#082f49',
}

const PALETTES: Record<string, Palette> = {
  gray: colors.gray,
  brand,
  red: colors.red,
  amber: colors.amber,
  emerald: colors.emerald,
  blue: colors.blue,
  indigo: colors.indigo,
  orange: colors.orange,
  rose: colors.rose,
}

// Neutres : on inverse l'échelle, en resserrant le milieu pour que les textes
// secondaires (400/500) restent lisibles sur fond sombre et que les fonds
// « légèrement teintés » (100) se détachent d'une carte (surface = gray-900).
const GRAY_DARK: Record<Shade, Shade> = {
  50: '950', 100: '800', 200: '700', 300: '600', 400: '500', 500: '400',
  600: '300', 700: '200', 800: '100', 900: '50', 950: '50',
}

// Couleurs d'accent : les fonds pâles (50-200) deviennent des fonds sombres
// teintés, les textes foncés (700-950) deviennent clairs. 300-600 ne bougent
// pas : ce sont les boutons pleins (bg-brand-600 + texte blanc) et les icônes.
const HUE_DARK: Record<Shade, Shade> = {
  50: '950', 100: '900', 200: '800', 300: '300', 400: '400', 500: '500',
  600: '600', 700: '300', 800: '200', 900: '100', 950: '50',
}

function rgbChannels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

function themeVars(mode: 'light' | 'dark'): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [name, palette] of Object.entries(PALETTES)) {
    const map = name === 'gray' ? GRAY_DARK : HUE_DARK
    for (const shade of SHADES) {
      vars[`--c-${name}-${shade}`] = rgbChannels(palette[mode === 'light' ? shade : map[shade]])
    }
  }
  // Fond des cartes, panneaux et champs (remplace bg-white).
  vars['--c-surface'] = rgbChannels(mode === 'light' ? '#ffffff' : colors.gray[900])
  return vars
}

function varPalette(name: string): Record<Shade, string> {
  return Object.fromEntries(
    SHADES.map((shade) => [shade, `rgb(var(--c-${name}-${shade}) / <alpha-value>)`]),
  ) as Record<Shade, string>
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ...Object.fromEntries(Object.keys(PALETTES).map((name) => [name, varPalette(name)])),
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        // Couleur de l'onglet courant : posée par [data-accent] (src/index.css).
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': { ...themeVars('light'), colorScheme: 'light' },
        // color-scheme : contrôles natifs (date picker, scrollbars, select) en sombre.
        '.dark': { ...themeVars('dark'), colorScheme: 'dark' },
      })
    }),
  ],
} satisfies Config
