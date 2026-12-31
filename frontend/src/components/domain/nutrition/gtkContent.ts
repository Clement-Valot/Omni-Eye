// frontend/src/components/domain/nutrition/gtkContent.ts
//
// Textes de l'onglet GTK (Good To Know). Repères généraux : rien ici ne dépend
// des données de l'utilisateur, elles arrivent par `data.besoins`.

export const ESSENTIALS = [
  { icon: '🥩', text: 'Des protéines complètes chaque jour.' },
  { icon: '🫒', text: 'De bonnes graisses, surtout dans les aliments : œufs, poissons gras, noix, avocat.' },
  { icon: '🌾', text: 'Des céréales complètes plutôt que raffinées.' },
  { icon: '🥦', text: "Des légumes sans modération, des fruits entiers plutôt qu'en jus." },
  { icon: '🍳', text: 'Des produits bruts, cuisinés maison.' },
  { icon: '📅', text: "L'équilibre se joue sur la semaine, pas sur un repas. Un écart se rattrape." },
]

export type EnergyMacro = 'proteines' | 'lipides' | 'glucides'

// La teinte d'un macro est la même dans la barre et sur sa carte (.series-colors).
export const ENERGY_MACROS: { key: EnergyMacro; label: string; icon: string; color: string; role: string; sources: string; detail: string }[] = [
  {
    key: 'proteines',
    label: 'Protéines',
    icon: '🧱',
    color: 'var(--series-1)',
    role: 'Les briques : muscles, peau, enzymes, anticorps',
    sources: 'Œufs, volaille, poisson, fromage blanc, soja, légumineuses',
    detail:
      "9 acides aminés sont essentiels : seule l'alimentation les apporte. Une protéine est complète quand elle contient les 9 en bonne proportion.",
  },
  {
    key: 'lipides',
    label: 'Lipides',
    icon: '💧',
    color: 'var(--series-2)',
    role: 'Membranes, hormones, transport des vitamines A, D, E et K',
    sources: "Huile d'olive, poissons gras, noix, avocat, œufs",
    detail:
      'Ne pas descendre sous 1 g par kilo de poids, même au régime. Les oméga-3 et 6 sont essentiels : viser environ 1 oméga-3 pour 4 oméga-6.',
  },
  {
    key: 'glucides',
    label: 'Glucides',
    icon: '⚡',
    color: 'var(--series-3)',
    role: 'Le carburant des muscles et du cerveau',
    sources: 'Fruits, légumes, légumineuses, céréales complètes',
    detail: 'Le cerveau consomme à lui seul une grande part du glucose de la journée.',
  },
]

export const ENERGY_PER_GRAM = [
  { label: 'protéines', kcal: 4 },
  { label: 'glucides', kcal: 4 },
  { label: 'lipides', kcal: 9 },
  { label: 'alcool', kcal: 7 },
]
export const RESTING_SHARE = "Le métabolisme de base représente environ 60 % de la dépense, l'activité s'y ajoute."

export const COMPLETE_PAIRS = ['riz + lentilles', 'blé + pois chiches', 'maïs + haricots']

export const FATS = {
  good: ['Oméga-3 : maquereau, sardine, hareng, saumon, noix', "Oméga-9 : huile d'olive, avocat, noisettes", "Pour cuire : huile d'olive"],
  limit: ['Beurre', 'Huile de palme, huile de coco', 'Charcuterie, chips'],
}

export const CARBS_SCALE = [
  { icon: '🫘', label: 'Légumineuses' },
  { icon: '🌾', label: 'Céréales complètes' },
  { icon: '🍎', label: 'Fruits entiers' },
  { icon: '🍚', label: 'Riz blanc et pain blanc' },
  { icon: '🧃', label: 'Jus et sucreries' },
]
export const CARBS_LEGEND = "Plus c'est lent, plus l'énergie dure et moins tu as de coup de mou."

export interface Side {
  icon: string
  title: string
  effect: string
  foods: string
}
export const FIBERS: Side[] = [
  { icon: '🫧', title: 'Solubles', effect: "Rassasient et ralentissent l'absorption du sucre", foods: 'Avoine, orge, oranges, prunes, fraises' },
  { icon: '🌾', title: 'Insolubles', effect: 'Accélèrent le transit', foods: 'Céréales complètes, légumineuses, graines' },
]
export const FIBERS_WARNING = "Augmente petit à petit : trop de fibres d'un coup provoque des ballonnements."
export const VITAMINS: Side[] = [
  { icon: '💧', title: "Solubles dans l'eau : B et C", effect: 'Peu stockées, sauf la B12 : en manger régulièrement', foods: 'Fruits, légumes, légumineuses, œufs, laitages' },
  {
    icon: '🫒',
    title: 'Solubles dans le gras : A, D, E, K',
    effect: "Stockées : possible d'en manger moins souvent, mais l'excès est possible",
    foods: 'Poissons gras, œufs, huiles, foie\u00a0; soleil pour la D',
  },
]
export const VITAMINS_WARNING =
  "Foie de morue en boîte : petite portion, une fois par mois au plus. 100 g dépassent la limite de vitamine A d'une journée (3 000 µg, EFSA 2024)."

export const WEEK = [
  { icon: '🐟', mark: '2 fois', period: 'par semaine', food: 'Poisson, dont 1 poisson gras' },
  { icon: '🥩', mark: '500 g', period: 'maximum par semaine', food: 'Viande rouge' },
  { icon: '🥕', mark: '5 portions', period: 'par jour', food: 'Fruits et légumes, environ 400 g' },
  { icon: '🌰', mark: '1 poignée', period: 'chaque jour', food: 'Fruits à coque' },
  { icon: '⚠️', mark: 'Exceptionnel', period: '', food: 'Anguille' },
]
export const WEEK_NOTE = "Varie les espèces de poisson : le thon n'est pas à prendre à chaque fois."

export const MEAL_IDEAS = [
  [['🥩', 'Viande hachée'], ['🍠', 'Patate douce'], ['🥣', 'Fromage blanc']],
  [['🍗', 'Poulet'], ['🌾', 'Quinoa'], ['🥒', 'Courgettes']],
  [['🥩', 'Viande hachée'], ['🥚', 'Œufs'], ['🍚', 'Riz']],
  [['🐟', 'Saumon'], ['🥬', 'Épinards'], ['🥑', 'Avocat']],
  [['🐟', 'Thon'], ['🥦', 'Brocoli'], ['🍠', 'Patate douce']],
]

export const DIAAS = [
  { food: 'Lait', score: 114 },
  { food: 'Œuf', score: 113 },
  { food: 'Bœuf', score: 112 },
  { food: 'Poulet', score: 108 },
  { food: 'Soja', score: 100 },
  { food: 'Pois chiches', score: 83 },
  { food: 'Riz', score: 60 },
  { food: 'Haricots rouges', score: 59 },
  { food: 'Avoine', score: 54 },
  { food: 'Amandes', score: 40 },
]
export const DIAAS_NOTE =
  'Au-dessus de 100, la protéine couvre tous les acides aminés essentiels. Valeurs indicatives, calculées pour de jeunes enfants.'
export const GLYCEMIC_INDEX =
  "Il mesure à quelle vitesse un aliment fait monter le sucre dans le sang, donc la sécrétion d'insuline."

// `doubles` : rang des doubles liaisons dessinées sur la chaîne.
export const FATTY_ACIDS = [
  { name: 'Saturé', doubles: [], text: 'Aucune double liaison, solide (beurre).' },
  { name: 'Mono-insaturé', doubles: [4], text: "Une double liaison, supporte la cuisson (huile d'olive)." },
  { name: 'Poly-insaturé', doubles: [2, 4, 6], text: 'Plusieurs doubles liaisons, fragile (oméga-3 et 6).' },
]

export const DISCLAIMER = 'Repères généraux, pas un avis médical.'
export const SOURCES = [
  { label: "conseils de l'Anses sur le poisson", url: 'https://www.anses.fr/fr/content/manger-du-poisson-pourquoi-comment' },
  { label: "avis de l'EFSA sur la vitamine A", url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11154838' },
]
