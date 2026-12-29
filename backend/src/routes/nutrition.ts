// backend/src/routes/nutrition.ts
import { Router } from 'express'
import * as nutrition from '../controllers/nutrition.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { FoodSchema, GroceryParams, GrocerySchema, IdParams, MealParams, MealSchema, ProductParams, ProfileSchema, RecipeSchema } from '../types/nutrition'

const router = Router()

router.use(authenticate)

router.get('/', nutrition.getNutrition)
router.put('/profil', validate(ProfileSchema), nutrition.saveProfile)
router.get('/produits/:code', validate(ProductParams, 'params'), nutrition.getProduct)

router.post('/aliments', validate(FoodSchema), nutrition.createFood)
router.put('/aliments/:id', validate(IdParams, 'params'), validate(FoodSchema), nutrition.updateFood)
router.delete('/aliments/:id', validate(IdParams, 'params'), nutrition.removeFood)

router.post('/recettes', validate(RecipeSchema), nutrition.createRecipe)
router.get('/recettes/:id/image', validate(IdParams, 'params'), nutrition.getRecipeImage)
router.put('/recettes/:id', validate(IdParams, 'params'), validate(RecipeSchema), nutrition.updateRecipe)
router.delete('/recettes/:id', validate(IdParams, 'params'), nutrition.archiveRecipe)

router.put('/repas/:date/:moment', validate(MealParams, 'params'), validate(MealSchema), nutrition.saveMeal)
router.delete('/repas/:date/:moment', validate(MealParams, 'params'), nutrition.removeMeal)

router.put('/courses/:semaine/:aliment', validate(GroceryParams, 'params'), validate(GrocerySchema), nutrition.saveGrocery)

export default router
