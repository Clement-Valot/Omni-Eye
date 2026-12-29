// backend/src/types/nutrition.ts
//
// En zod/v4 : ces schémas décrivent aussi les outils de l'agent (z.toJSONSchema).
import { z } from 'zod/v4'
import { FOOD_TYPES, MICROS, MOMENTS } from '../lib/nutrition'

const text = (max: number) => z.string().trim().min(1).max(max)
const grams = z.number().min(0).max(1000)
const WebUrl = z.url({ protocol: /^https$/ }).max(1000)

export const FoodSchema = z.strictObject({
  nom: text(80),
  type: z.enum(FOOD_TYPES),
  kcal: z.number().min(0).max(1000).describe('Pour 100 g, comme toutes les valeurs'),
  proteines: grams,
  glucides: grams,
  lipides: grams,
  fibres: grams,
  micros: z
    .partialRecord(z.enum(MICROS), z.number().min(0).max(100_000))
    .describe('Pour 100 g. mg : vitamineC, vitamineE, calcium, fer, magnesium, potassium, zinc ; µg : vitamineA, vitamineB9, vitamineB12, vitamineD, vitamineK ; g : omega3'),
  prixKg: z.number().min(0).max(1000).nullable().describe('Prix moyen en magasin, en euros par kilo ; null : inconnu'),
  piece: z.number().positive().max(5000).nullable().describe("Poids moyen d'une pièce en grammes, si l'aliment s'achète à la pièce"),
  saison: z.array(z.number().int().min(1).max(12)).max(12).describe("Mois de saison en France, de 1 à 12 ; vide : toute l'année"),
  conseille: z.boolean().nullable().describe("À privilégier (true), à limiter (false) ou sans avis (null) : choix de l'utilisateur"),
  codeBarres: z.string().regex(/^\d{8,14}$/).nullable(),
})

const recipeFields = {
  nom: text(120),
  description: text(1000),
  etapes: z.array(text(600)).max(20).describe('Préparation, une étape par ligne'),
  image: WebUrl.nullable().describe("Adresse https d'une photo du plat, ou de la page de la recette"),
  tempsMin: z.number().int().min(1).max(600),
  batch: z.boolean().describe('Se prépare le dimanche soir pour plusieurs déjeuners au travail'),
  personnes: z.number().int().min(1).max(20).describe('Nombre de portions pour les quantités données'),
}
const quantity = z.number().positive().max(20_000).describe('Grammes (ou millilitres) pour toutes les portions')

export const RecipeSchema = z.strictObject({
  ...recipeFields,
  ingredients: z.array(z.strictObject({ aliment: z.uuid(), grammes: quantity })).min(1).max(40),
})

const FreeMeal = z.strictObject({
  nom: text(120),
  kcal: z.number().min(0).max(10_000).nullable(),
  proteines: grams.nullable(),
  glucides: grams.nullable(),
  lipides: grams.nullable(),
})

export const MealSchema = z
  .strictObject({
    recette: z.uuid().nullable(),
    libre: FreeMeal.nullable(), // sortie, fast-food… : hors du catalogue
    personnes: z.number().int().min(1).max(20),
  })
  .refine(({ recette, libre }) => (recette === null) !== (libre === null), { error: 'Une recette ou un plat libre' })

export const MealParams = z.object({ date: z.iso.date(), moment: z.enum(MOMENTS) })
export const IdParams = z.object({ id: z.uuid() })
export const ProductParams = z.object({ code: z.string().regex(/^\d{8,14}$/) })
export const GroceryParams = z.object({ semaine: z.iso.date(), aliment: z.uuid() })

export const GrocerySchema = z.strictObject({
  manuel: z.boolean(), // ajouté par l'utilisateur, en plus du menu
  ajoute: z.number().min(0).max(100_000), // grammes ajoutés ; 0 : sans quantité
  coche: z.number().min(0).max(1_000_000).nullable(), // grammes pris en rayon ; null : à prendre
})

export const ProfileSchema = z.strictObject({
  sexe: z.enum(['homme', 'femme']).nullable(),
  naissance: z.number().int().min(1900).max(2100).nullable(), // année
  taille: z.number().min(100).max(250).nullable(), // cm
  poids: z.number().min(30).max(300).nullable(), // null : dernier poids de la page Santé
  objectif: z.enum(['seche', 'maintien', 'masse']),
})

// Publications de l'agent : par nom, il ne connaît pas les identifiants.
export const FoodsPublication = z.strictObject({ aliments: z.array(FoodSchema).min(1).max(60) })
export const RecipesPublication = z.strictObject({
  recettes: z
    .array(
      z.strictObject({
        ...recipeFields,
        ingredients: z
          .array(z.strictObject({ aliment: text(80).describe("Nom exact d'un aliment de la base"), grammes: quantity }))
          .min(1)
          .max(40),
      }),
    )
    .min(1)
    .max(30),
})
export const MenuPublication = z.strictObject({
  repas: z
    .array(
      z.strictObject({
        date: z.iso.date(),
        moment: z.enum(MOMENTS),
        recette: text(120).describe('Nom exact d\'une recette enregistrée'),
        personnes: z.number().int().min(1).max(20).default(1),
      }),
    )
    .min(1)
    .max(120),
})

export type FoodDto = z.infer<typeof FoodSchema>
export type RecipeDto = z.infer<typeof RecipeSchema>
export type MealDto = z.infer<typeof MealSchema>
export type GroceryDto = z.infer<typeof GrocerySchema>
export type ProfileDto = z.infer<typeof ProfileSchema>
export type RecipesPublicationDto = z.infer<typeof RecipesPublication>
export type MenuPublicationDto = z.infer<typeof MenuPublication>
