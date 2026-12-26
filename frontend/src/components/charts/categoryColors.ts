// frontend/src/components/charts/categoryColors.ts
//
// Une couleur unie par catégorie, celle du domaine quand il y en a un (index.css) :
// marron Appartement, jaune Finance, vert Nutrition, rouge Santé, bleu Loisirs,
// rose Développement, orange Sport. À plus de douze teintes, deux couleurs ne
// peuvent plus être distinctes pour tous : le nom est toujours écrit ou affiché au clic.
export interface SliceColor {
  fill: string
  ink: string // texte posé dessus
}

const DARK = '#111827'
const onLight = (fill: string): SliceColor => ({ fill, ink: DARK })
const onDark = (fill: string): SliceColor => ({ fill, ink: '#ffffff' })

export const NEUTRAL: SliceColor = { fill: 'rgb(var(--c-gray-300))', ink: 'rgb(var(--c-gray-900))' }

const BY_NAME: Record<string, SliceColor> = {
  courses: onLight('#6ddc8b'),
  restaurants: onDark('#1c7a45'),
  shopping: onLight('#b39dfa'),
  logement: onDark('#96653c'),
  loisirs: onLight('#6cc8f5'),
  transport: onDark('#2b5fc7'),
  sante: onLight('#f4615f'),
  soins: onLight('#12a5b5'),
  formation: onLight('#f9a8d4'),
  investissement: onLight('#fbd935'),
  sport: onLight('#fb9a3c'),
  impots: onDark('#3f4a63'),
  cadeau: onDark('#c2268f'),
}

// Catégories créées par l'utilisateur et sans domaine connu.
const EXTRA = [onDark('#6d28d9'), onDark('#1e2a78'), onDark('#9f1f3f'), onLight('#d3c2a0')]

const key = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()

const known = (name: string): SliceColor | undefined => BY_NAME[key(name)] ?? BY_NAME[key(name).replace(/[sx]$/, '')]

// `categories` : toutes celles de l'utilisateur, pour que la couleur ne dépende pas de la période affichée.
export function categoryColor(name: string, categories: string[]): SliceColor {
  const color = known(name)
  if (color) return color
  const index = categories.filter((category) => !known(category)).indexOf(name)
  return EXTRA[Math.max(0, index) % EXTRA.length]
}

// Ameublement : uniquement des marrons, comme la page Appartement. Clairs et
// foncés alternent pour que deux parts voisines restent distinctes.
const FURNISHING: Record<string, SliceColor> = {
  meuble: onDark('#96653c'),
  electromenager: onLight('#ddb68a'),
  decoration: onDark('#6e4323'),
  'materiel cuisine': onLight('#c48e58'),
  electronique: onDark('#4f2f1a'),
  autre: onLight('#ecd6b8'),
}

const FURNISHING_EXTRA = [onDark('#82522c'), onLight('#d0a273'), onDark('#5f3a20'), onLight('#e5c69f'), onLight('#b07b49')]

export function furnishingColor(type: string, types: string[]): SliceColor {
  const others = types.filter((name) => !FURNISHING[key(name)])
  return FURNISHING[key(type)] ?? FURNISHING_EXTRA[Math.max(0, others.indexOf(type)) % FURNISHING_EXTRA.length]
}

// Revenus : nuances de vert, de la plus grosse source à la plus petite.
export const INCOME_COLORS: SliceColor[] = [
  onDark('#14532d'),
  onDark('#1a7f42'),
  onLight('#2fa65c'),
  onLight('#57c27e'),
  onLight('#83d6a0'),
  onLight('#a9e5bd'),
  onLight('#c9f0d5'),
  onLight('#e2f7e8'),
]
