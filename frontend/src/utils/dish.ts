// frontend/src/utils/dish.ts
//
// Dessin d'un plat à partir de ses ingrédients, vu de dessus : l'image d'une
// recette sans photo. Toujours le même pour une même recette.
import type { Food, FoodType, RecipeInput } from '@/types/nutrition'
import { plain } from './nutrition'

type Shape = 'leaf' | 'disc' | 'chunk' | 'grain' | 'floret' | 'strip' | 'egg' | 'fillet'
interface Look {
  color: string
  shape: Shape
}
export interface Piece extends Look {
  x: number
  y: number
  size: number
  angle: number
}
export interface Dish {
  sauce: string // fond du plat
  pieces: Piece[] // dans un cercle de rayon 100 centré en 0,0
}

// Premier motif trouvé dans le nom de l'aliment ; sinon l'allure de son type.
const LOOKS: [RegExp, Look][] = [
  [/brocoli/, { color: '#4d8b3a', shape: 'floret' }],
  [/chou-fleur/, { color: '#f1e6c8', shape: 'floret' }],
  [/epinard|mache|salade/, { color: '#3f7d34', shape: 'leaf' }],
  [/endive/, { color: '#dbe39a', shape: 'leaf' }],
  [/poireau/, { color: '#9cc46a', shape: 'disc' }],
  [/butternut|patate douce/, { color: '#ec9a3c', shape: 'chunk' }],
  [/carotte/, { color: '#f0802e', shape: 'disc' }],
  [/tomate|poivron/, { color: '#d9432f', shape: 'chunk' }],
  [/champignon/, { color: '#c9a883', shape: 'disc' }],
  [/oignon/, { color: '#e8c9d3', shape: 'strip' }],
  [/pomme de terre/, { color: '#efcf72', shape: 'chunk' }],
  [/mais/, { color: '#f6cf3a', shape: 'grain' }],
  [/corail/, { color: '#ee9b4f', shape: 'grain' }],
  [/lentille/, { color: '#7a6a3c', shape: 'grain' }],
  [/pois chiche|soja/, { color: '#e3bd74', shape: 'grain' }],
  [/haricot/, { color: '#8a2f2b', shape: 'grain' }],
  [/^oeuf/, { color: '#f7b92f', shape: 'egg' }],
  [/saumon/, { color: '#f2906b', shape: 'fillet' }],
  [/sardine|hareng|thon/, { color: '#8fa3ad', shape: 'fillet' }],
  [/poulet|volaille/, { color: '#e3b47d', shape: 'strip' }],
  [/jambon|bacon|charcuterie/, { color: '#eda3a0', shape: 'strip' }],
  [/pates|nouille/, { color: '#e2b765', shape: 'strip' }],
  [/riz brun|quinoa|boulgour|orge/, { color: '#d9bd8b', shape: 'grain' }],
  [/sarrasin/, { color: '#a98052', shape: 'fillet' }],
  [/pain/, { color: '#b97f43', shape: 'chunk' }],
  [/kiwi/, { color: '#8fbf3f', shape: 'disc' }],
  [/pomme/, { color: '#e9e2ac', shape: 'chunk' }],
  [/citron/, { color: '#f7dc4a', shape: 'disc' }],
  [/clementine|orange/, { color: '#f59331', shape: 'disc' }],
  [/noix/, { color: '#a5713f', shape: 'chunk' }],
]
const TYPE_LOOKS: Partial<Record<FoodType, Look>> = {
  Légume: { color: '#7fb055', shape: 'chunk' },
  Fruit: { color: '#e06a5a', shape: 'disc' },
  Viande: { color: '#8b4a32', shape: 'chunk' },
  Poisson: { color: '#f3eee2', shape: 'fillet' },
  Céréale: { color: '#e4cd9f', shape: 'grain' },
  Légumineuse: { color: '#b98d55', shape: 'grain' },
  'Fruit à coque': { color: '#a5713f', shape: 'chunk' },
  'Produit laitier': { color: '#fbf4dc', shape: 'chunk' },
}
const MIXED = /soupe|veloute|dahl|curry|chili|risotto|porridge|bol de/
const SIZES: Record<Shape, number> = { leaf: 19, disc: 12, chunk: 12, grain: 5.5, floret: 16, strip: 15, egg: 21, fillet: 30 }
const SPREAD = 78

export function dishOf(recipe: Pick<RecipeInput, 'nom' | 'ingredients'>, foods: Map<string, Food>): Dish {
  // Générateur congruentiel : Math.random changerait le dessin à chaque rendu.
  let seed = [...recipe.nom].reduce((hash, char) => (hash * 31 + char.codePointAt(0)!) % 2147483647, 7)
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647

  const visible = recipe.ingredients
    .flatMap(({ aliment, grammes }) => {
      const food = foods.get(aliment)
      const look = food && (LOOKS.find(([pattern]) => pattern.test(plain(food.nom)))?.[1] ?? TYPE_LOOKS[food.type])
      return look ? [{ look, grammes }] : []
    })
    .sort((a, b) => b.grammes - a.grammes)
    .slice(0, 6)
  const mixed = MIXED.test(plain(recipe.nom))
  const [base] = visible
  // Mélangé : le premier ingrédient fait le fond, les autres sont parsemés.
  // Sinon chaque ingrédient a sa part de l'assiette.
  const placed = mixed ? visible.slice(1) : visible
  const total = placed.reduce((sum, { grammes }) => sum + Math.sqrt(grammes), 0)
  let start = random() * Math.PI * 2
  const pieces = placed.flatMap(({ look, grammes }) => {
    const share = Math.sqrt(grammes) / total
    const from = start
    start += share * Math.PI * 2
    const area = mixed ? 0.35 : 1.25
    const count = Math.max(look.shape === 'fillet' || look.shape === 'egg' ? 2 : 4, Math.round((share * Math.PI * SPREAD ** 2 * area) / (SIZES[look.shape] ** 2 * 2.2)))
    return Array.from({ length: look.shape === 'fillet' || look.shape === 'egg' ? Math.min(count, 2) : Math.min(count, 60) }, (): Piece => {
      const angle = mixed ? random() * Math.PI * 2 : from + (0.12 + random() * 0.76) * share * Math.PI * 2
      const distance = Math.sqrt(0.06 + random() * 0.94) * SPREAD * (SIZES[look.shape] > 20 ? 0.7 : 1)
      return { ...look, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: SIZES[look.shape] * (0.85 + random() * 0.3), angle: random() * 360 }
    })
  })
  return { sauce: mixed && base ? base.look.color : '#f4ecdc', pieces }
}
