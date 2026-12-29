// backend/src/controllers/nutrition.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import type { Moment } from '../lib/nutrition'
import { nutritionService } from '../services/nutrition.service'
import { routeParam, type AuthenticatedRequest } from '../types/express'
import type { FoodDto, GroceryDto, MealDto, ProfileDto, RecipeDto } from '../types/nutrition'

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<void>

const handle =
  (run: (req: AuthenticatedRequest, res: Response) => Promise<void>): Handler =>
  async (req, res, next) => {
    try {
      await run(req as AuthenticatedRequest, res)
    } catch (err) {
      next(err)
    }
  }

export const getNutrition = handle(async ({ user }, res) => {
  res.json({ data: await nutritionService.overview(user.id, parisDay(new Date())) })
})

export const createFood = handle(async (req, res) => {
  res.status(201).json({ data: { id: await nutritionService.saveFood(req.user.id, null, req.body as FoodDto) } })
})

export const updateFood = handle(async (req, res) => {
  await nutritionService.saveFood(req.user.id, routeParam(req, 'id'), req.body as FoodDto)
  res.status(204).end()
})

export const removeFood = handle(async (req, res) => {
  await nutritionService.removeFood(req.user.id, routeParam(req, 'id'))
  res.status(204).end()
})

export const createRecipe = handle(async (req, res) => {
  await nutritionService.saveRecipe(req.user.id, null, req.body as RecipeDto)
  res.status(204).end()
})

export const updateRecipe = handle(async (req, res) => {
  await nutritionService.saveRecipe(req.user.id, routeParam(req, 'id'), req.body as RecipeDto)
  res.status(204).end()
})

export const archiveRecipe = handle(async (req, res) => {
  if (!(await nutritionService.archiveRecipe(req.user.id, routeParam(req, 'id')))) throw appError('Recette introuvable', 404)
  res.status(204).end()
})

// Relayée par l'API : la CSP n'autorise aucun site tiers.
export const getRecipeImage = handle(async (req, res) => {
  const image = await nutritionService.recipeImage(req.user.id, routeParam(req, 'id'))
  if (!image) {
    res.set('Cache-Control', 'no-store').status(204).send()
    return
  }
  res.set({ 'Cache-Control': 'private, max-age=2592000', 'Content-Type': image.type }).send(image.body)
})

export const saveMeal = handle(async (req, res) => {
  await nutritionService.saveMeal(req.user.id, routeParam(req, 'date'), routeParam(req, 'moment') as Moment, req.body as MealDto)
  res.status(204).end()
})

export const removeMeal = handle(async (req, res) => {
  await nutritionService.removeMeal(req.user.id, routeParam(req, 'date'), routeParam(req, 'moment') as Moment)
  res.status(204).end()
})

export const saveGrocery = handle(async (req, res) => {
  await nutritionService.saveGrocery(req.user.id, routeParam(req, 'semaine'), routeParam(req, 'aliment'), req.body as GroceryDto)
  res.status(204).end()
})

export const saveProfile = handle(async (req, res) => {
  await nutritionService.saveProfile(req.user.id, req.body as ProfileDto)
  res.status(204).end()
})

export const getProduct = handle(async (req, res) => {
  const product = await nutritionService.product(routeParam(req, 'code'))
  if (!product) throw appError("Ce produit n'est pas dans Open Food Facts", 404)
  res.json({ data: product })
})
