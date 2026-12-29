// backend/src/integrations/openFoodFacts.ts
//
// Produit scanné, lu dans Open Food Facts (gratuit, sans clé). Seul le code
// barres est envoyé. La note suit l'esprit de Yuka (60 % nutrition, 30 %
// additifs, 10 % bio) sans être la sienne : ses tables ne sont pas publiques.
import { z } from 'zod'
import { externalFetch, unexpectedResponse } from './http'

const SOURCE = 'Open Food Facts'
const FIELDS = 'product_name_fr,product_name,brands,nutriscore_grade,nova_group,additives_tags,labels_tags,nutriments'

export type Risk = 'eleve' | 'modere'

export interface ScannedProduct {
  code: string
  nom: string
  marque: string | null
  nutriscore: string | null // a à e
  nova: number | null // 1 à 4, 4 : ultra-transformé
  bio: boolean
  additifs: { code: string; risque: Risk | null }[]
  note: number | null // sur 100 ; null : Nutri-Score inconnu
  valeurs: Record<'kcal' | 'proteines' | 'glucides' | 'lipides' | 'fibres' | 'sucres' | 'sature' | 'sel', number | null> // pour 100 g
}

// Classement prudent d'Omni Eye : colorants azoïques, nitrites, dioxyde de
// titane et BHA en risque élevé ; phosphates, sulfites, édulcorants, certains
// épaississants et émulsifiants en risque modéré.
const HIGH = ['e102', 'e104', 'e110', 'e122', 'e124', 'e129', 'e171', 'e249', 'e250', 'e251', 'e252', 'e320']
const MODERATE = [
  'e150c', 'e150d', 'e211', 'e220', 'e221', 'e222', 'e223', 'e224', 'e228', 'e338', 'e339', 'e340', 'e341', 'e407', 'e433',
  'e450', 'e451', 'e452', 'e466', 'e471', 'e621', 'e950', 'e951', 'e955',
]
const NUTRITION_POINTS: Record<string, number> = { a: 60, b: 47, c: 32, d: 15, e: 0 }

function riskOf(additive: string): Risk | null {
  // « e450i » est une forme de e450, mais e150d n'est pas e150.
  const matches = (known: string): boolean => additive === known || additive.replace(/[ivx]+$/, '') === known
  if (HIGH.some(matches)) return 'eleve'
  return MODERATE.some(matches) ? 'modere' : null
}

export function productScore(grade: string | null, risks: (Risk | null)[], organic: boolean): number | null {
  const nutrition = grade === null ? undefined : NUTRITION_POINTS[grade]
  if (nutrition === undefined) return null
  const high = risks.includes('eleve')
  const additives = high ? 0 : Math.max(0, 30 - 10 * risks.filter((risk) => risk === 'modere').length)
  const score = nutrition + additives + (organic ? 10 : 0)
  return high ? Math.min(score, 49) : score
}

const loose = z.union([z.number(), z.string()]).optional().transform((value) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number >= 0 ? number : null
})

const Payload = z.object({
  product: z
    .object({
      product_name_fr: z.string().optional(),
      product_name: z.string().optional(),
      brands: z.string().optional(),
      nutriscore_grade: z.string().optional(),
      nova_group: loose,
      additives_tags: z.array(z.string()).default([]),
      labels_tags: z.array(z.string()).default([]),
      nutriments: z
        .object({
          'energy-kcal_100g': loose,
          proteins_100g: loose,
          carbohydrates_100g: loose,
          fat_100g: loose,
          fiber_100g: loose,
          sugars_100g: loose,
          'saturated-fat_100g': loose,
          salt_100g: loose,
        })
        .partial()
        .default({}),
    })
    .optional(),
})

export function parseProduct(code: string, payload: unknown): ScannedProduct | null {
  const parsed = Payload.safeParse(payload)
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  const { product } = parsed.data
  const nom = product?.product_name_fr?.trim() || product?.product_name?.trim()
  if (!product || !nom) return null
  const grade = product.nutriscore_grade && product.nutriscore_grade in NUTRITION_POINTS ? product.nutriscore_grade : null
  const bio = product.labels_tags.includes('en:organic')
  const additifs = product.additives_tags
    .map((tag) => tag.replace(/^\w+:/, ''))
    .filter((additive) => /^e\d/.test(additive))
    .map((additive) => ({ code: additive.toUpperCase(), risque: riskOf(additive) }))
  const values = product.nutriments
  return {
    code,
    nom,
    marque: product.brands?.split(',')[0].trim() || null,
    nutriscore: grade,
    nova: product.nova_group,
    bio,
    additifs,
    note: productScore(grade, additifs.map(({ risque }) => risque), bio),
    valeurs: {
      kcal: values['energy-kcal_100g'] ?? null,
      proteines: values.proteins_100g ?? null,
      glucides: values.carbohydrates_100g ?? null,
      lipides: values.fat_100g ?? null,
      fibres: values.fiber_100g ?? null,
      sucres: values.sugars_100g ?? null,
      sature: values['saturated-fat_100g'] ?? null,
      sel: values.salt_100g ?? null,
    },
  }
}

// null : produit absent de la base.
export async function fetchProduct(code: string): Promise<ScannedProduct | null> {
  const res = await externalFetch(`https://world.openfoodfacts.org/api/v3/product/${code}?fields=${FIELDS}`, {
    source: SOURCE,
    acceptStatus: [404],
    headers: { 'User-Agent': 'FoodScan/1.0', Accept: 'application/json' },
  })
  if (res.status === 404) {
    await res.body?.cancel()
    return null
  }
  return parseProduct(code, await res.json().catch(() => null))
}
