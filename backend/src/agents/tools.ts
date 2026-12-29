// backend/src/agents/tools.ts
//
// Outils exposés à Claude. Chacun ne lit que les données de sa page et n'écrit
// que la publication de son agent : aucun ne modifie les entrées.
import { z } from 'zod/v4'
import { agentsService } from '../services/agents.service'
import { entriesService } from '../services/entries.service'
import { goalsService } from '../services/goals.service'
import { nutritionService } from '../services/nutrition.service'
import { FoodsPublication, MenuPublication, RecipesPublication } from '../types/nutrition'
import { readFinances } from './finances'
import { readNutrition } from './nutrition'
import { portfolioService } from '../services/portfolio.service'
import { GauthierichePublication, ThresholdsPublication, TurabdosPublication } from './registry'

const DAY_MS = 86_400_000

export interface AgentTool {
  name: string
  title: string
  description: string
  readOnly: boolean
  input: z.ZodType
  run: (userId: string, input: unknown) => Promise<unknown>
}

// Conserve le lien entre le schéma et le type reçu par run().
function tool<S extends z.ZodType>(
  definition: Omit<AgentTool, 'input' | 'run'> & {
    input: S
    run: (userId: string, input: z.output<S>) => Promise<unknown>
  },
): AgentTool {
  return definition as unknown as AgentTool
}

// Récupération utile à un coach. Le poids et la masse grasse restent à la page Santé.
const RECOVERY_METRICS = [
  'sleepHours',
  'energyLevel',
  'restingHr',
  'maxHr',
  'stress',
  'bodyBatteryMax',
  'bodyBatteryMin',
  'steps',
  'caloriesBurned',
  'intensityMinutes',
] as const

const day = (date: Date): string => date.toISOString().slice(0, 10)

export function parisDay(now: Date): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(now)
}

export const TOOLS: AgentTool[] = [
  tool({
    name: 'turabdos_lire_sport',
    title: 'Lire le sport',
    description:
      "Séances de sport, récupération quotidienne (sommeil en heures, body battery, stress, fréquence cardiaque, pas), objectifs sportifs et dernière publication de Turabdos. Une séance du programme faite dans Omni Eye porte `programme` (chaque série avec `fait`) et `notes`, le commentaire de l'utilisateur : ressenti, douleurs, séries réduites, exercices adaptés. En tenir compte pour la suite. À appeler avant toute analyse. Une mesure absente n'a pas été relevée : ce n'est pas un zéro.",
    readOnly: true,
    input: z.strictObject({
      jours: z.number().int().min(1).max(365).default(30).describe("Profondeur d'historique, en jours"),
    }),
    run: async (userId, { jours }) => {
      const today = parisDay(new Date())
      const from = day(new Date(Date.parse(today) - (jours - 1) * DAY_MS))
      const period = { from, to: today, limit: 1000, offset: 0 }
      const [sessions, health, goals, previous] = await Promise.all([
        entriesService.list(userId, { ...period, domain: 'SPORT' }),
        entriesService.list(userId, { ...period, domain: 'HEALTH' }),
        goalsService.list(userId, { domain: 'SPORT', status: 'all' }),
        agentsService.publication(userId, 'turabdos'),
      ])
      return {
        aujourdhui: today,
        depuis: from,
        seances: sessions.data.map((entry) => ({
          date: day(entry.date),
          ...(entry.metrics as Record<string, unknown>),
          ...(entry.notes && { notes: entry.notes }),
        })),
        recuperation: health.data.flatMap((entry) => {
          const metrics = entry.metrics as Record<string, unknown>
          const kept = RECOVERY_METRICS.filter((key) => metrics[key] !== undefined)
          return kept.length === 0
            ? []
            : [{ date: day(entry.date), ...Object.fromEntries(kept.map((key) => [key, metrics[key]])) }]
        }),
        objectifs: goals.map((goal) => ({
          titre: goal.title,
          description: goal.description,
          cible: goal.targetValue,
          actuel: goal.currentValue,
          unite: goal.unit,
          echeance: goal.deadline && day(goal.deadline),
          atteint: goal.isCompleted,
        })),
        dernierePublication: previous,
      }
    },
  }),
  tool({
    name: 'turabdos_publier',
    title: 'Publier le programme',
    description:
      "Affiche les prochaines séances dans la page Sport d'Omni Eye, une case à cocher par série. Remplace toute la publication précédente : renvoyer aussi les séances encore à faire, lues avec turabdos_lire_sport. Texte simple, sans Markdown.",
    readOnly: false,
    input: TurabdosPublication,
    run: async (userId, publication) => {
      await agentsService.publish(userId, 'turabdos', publication)
      return { publie: true, seances: publication.seances.length }
    },
  }),
  tool({
    name: 'gauthieriche_lire_finances',
    title: 'Lire les finances',
    description:
      "Soldes par compte, revenus et dépenses par mois, opérations bancaires, état des connexions bancaires, catégories de l'utilisateur, dépenses et revenus du dernier mois, dépenses qui reviennent chaque mois avec leur prochaine date, objectifs financiers, actions détenues en bourse (cours, prix d'achat, dividende, seuil de vente, rendement par année), SCPI, PER et assurance vie (relevés saisis à la main par l'utilisateur, rendement par année), dernière publication de Gauthiériche et actions terminées avec le commentaire de l'utilisateur. À appeler avant toute analyse. Vérifier `banque.derniereOperation` : si elle est ancienne, les données ne décrivent pas la situation actuelle, le dire. Un libellé absent est inconnu : ne pas le deviner. `commentaire` est la précision donnée par l'utilisateur sur une opération. L'utilisateur classe ses opérations dans Omni Eye : `categorie` null veut dire pas encore classée, l'inviter à le faire si cela fausse l'analyse. `parMois` ignore les opérations classées « Virement interne » ; le premier et le dernier mois peuvent être incomplets.",
    readOnly: true,
    input: z.strictObject({
      mois: z.number().int().min(1).max(24).default(6).describe('Nombre de mois, mois en cours compris'),
    }),
    run: (userId, { mois }) => readFinances(userId, mois, parisDay(new Date())),
  }),
  tool({
    name: 'gauthieriche_publier',
    title: 'Publier les actions et le budget',
    description:
      "Affiche dans la page Finance d'Omni Eye les actions à faire, les plafonds de budget et la projection. Remplace toute la publication précédente : renvoyer aussi les actions encore à faire, le budget et la projection à garder, lus avec gauthieriche_lire_finances. N'exécute aucun ordre ni virement. Texte simple, sans Markdown.",
    readOnly: false,
    input: GauthierichePublication,
    run: async (userId, publication) => {
      await agentsService.publish(userId, 'gauthieriche', publication)
      return { publie: true, actions: publication.actions.length }
    },
  }),
  tool({
    name: 'gauthieriche_publier_seuils',
    title: 'Publier les seuils de vente',
    description:
      "Affiche un seuil de vente sous chaque action de l'encadré Bourse d'Omni Eye. Lire d'abord les actions avec gauthieriche_lire_finances, puis chercher sur le web les dernières actualités de chaque valeur. Remplace tous les seuils précédents, sans toucher aux actions, au budget ni à la projection. N'exécute aucun ordre. Texte simple, sans Markdown.",
    readOnly: false,
    input: ThresholdsPublication,
    run: async (userId, { seuils }) => {
      const ecartes = await portfolioService.saveThresholds(userId, seuils)
      return { publie: true, seuils: seuils.length - ecartes.length, nonDetenus: ecartes }
    },
  }),
  tool({
    name: 'nutrition_lire',
    title: "Lire l'alimentation",
    description:
      "Besoins par jour, base d'aliments (valeurs et prix), catalogue de recettes avec apports et coût par personne, plats mangés et menu à venir. À appeler avant toute proposition. `besoinsParJour` null : l'utilisateur doit remplir « Mes besoins » dans la page Nutrition. `conseille` false : aliment à limiter. Les apports, les besoins et les coûts sont calculés par Omni Eye : ne pas les recalculer. `vitaminesIncompletes` : vitamines et minéraux sous-estimés, faute de valeurs pour un ingrédient ; ne pas en conclure un manque. `choisiParUtilisateur` : repas qu'il a changé lui-même, y voir ses goûts et ses écarts, sans jugement.",
    readOnly: true,
    input: z.strictObject({
      jours: z.number().int().min(1).max(365).default(28).describe("Profondeur de l'historique des repas, en jours"),
    }),
    run: (userId, { jours }) => readNutrition(userId, jours, parisDay(new Date())),
  }),
  tool({
    name: 'nutrition_publier_aliments',
    title: 'Ajouter des aliments',
    description:
      "Ajoute des aliments à la base d'Omni Eye, ou remplace ceux du même nom : pour corriger un aliment, renvoyer ses valeurs lues avec nutrition_lire ; les vitamines et minéraux omis sont gardés. Valeurs moyennes pour 100 g de l'aliment tel que pesé dans les recettes (cru et sec), tirées d'une table reconnue comme la table Ciqual ; ne pas inventer une valeur, omettre le micronutriment inconnu.",
    readOnly: false,
    input: FoodsPublication,
    run: async (userId, { aliments }) => {
      await nutritionService.publishFoods(userId, aliments)
      return { publie: true, aliments: aliments.length }
    },
  }),
  tool({
    name: 'nutrition_publier_recettes',
    title: 'Publier des recettes',
    description:
      "Ajoute des recettes au catalogue d'Omni Eye, ou remplace celles du même nom. Chaque ingrédient est un aliment de la base : publier d'abord les aliments manquants. Donne en retour les apports et le coût par personne. Texte simple, sans Markdown.",
    readOnly: false,
    input: RecipesPublication,
    run: async (userId, publication) => ({ publie: true, recettes: await nutritionService.publishRecipes(userId, publication) }),
  }),
  tool({
    name: 'nutrition_publier_menu',
    title: 'Publier le menu',
    description:
      "Place des recettes du catalogue dans le menu, à partir d'aujourd'hui ; la liste de courses en découle. Les déjeuners des jours de travail viennent surtout de recettes `batch`, préparées le dimanche soir. Choisir des fruits et légumes de saison, varier les protéines et ne pas répéter les plats récents. Un repas choisi par l'utilisateur n'est jamais remplacé (`gardes`). Donne en retour les apports de chaque jour à comparer aux besoins : corriger le menu si l'écart est grand.",
    readOnly: false,
    input: MenuPublication,
    run: (userId, publication) => nutritionService.publishMenu(userId, publication, parisDay(new Date())),
  }),
]
