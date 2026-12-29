// backend/src/agents/nutrition.ts
import { MICROS } from '../lib/nutrition'
import { nutritionService, summary } from '../services/nutrition.service'

const DAY_MS = 86_400_000

// Le poids reste à la page Santé : l'agent ne reçoit que les besoins calculés.
export async function readNutrition(userId: string, jours: number, today: string) {
  const { aliments, recettes, repas, profil, besoins } = await nutritionService.overview(userId, today)
  const from = new Date(Date.parse(today) - jours * DAY_MS).toISOString().slice(0, 10)
  const foodName = new Map(aliments.map(({ id, nom }) => [id, nom]))
  const recipeName = new Map(recettes.map(({ id, nom }) => [id, nom]))
  const incomplete = new Set(aliments.filter(({ micros }) => MICROS.some((key) => micros[key] === undefined)).map(({ id }) => id))
  const describe = ({ date, moment, recette, libre, personnes, choisi }: (typeof repas)[number]) => ({
    date,
    moment,
    plat: recette ? recipeName.get(recette) : libre?.nom,
    horsCatalogue: recette === null,
    personnes,
    choisiParUtilisateur: choisi,
  })
  return {
    aujourdhui: today,
    objectif: profil.objectif,
    besoinsParJour: besoins?.besoins ?? null,
    aliments: aliments.map(({ id: _id, codeBarres: _code, micros: _micros, ...food }) => food),
    recettes: recettes
      .filter(({ archivee }) => !archivee)
      .map((recipe) => ({
        nom: recipe.nom,
        description: recipe.description,
        etapes: recipe.etapes,
        image: recipe.image,
        tempsMin: recipe.tempsMin,
        batch: recipe.batch,
        personnes: recipe.personnes,
        ingredients: recipe.ingredients.map(({ aliment, grammes }) => ({ aliment: foodName.get(aliment), grammes })),
        parPersonne: summary(recipe),
        vitaminesIncompletes: recipe.ingredients.some(({ aliment }) => incomplete.has(aliment)),
        cuisinee: recipe.cuisinee,
        dernierJour: recipe.dernierJour,
      })),
    mange: repas.filter(({ date }) => date >= from && date < today).map(describe),
    menu: repas.filter(({ date }) => date >= today).map(describe),
  }
}
