// frontend/src/components/domain/activityDomains.ts
//
// Développement perso, Loisirs et Appartement partagent la même forme
// d'entrée : « une activité, une catégorie, une durée », plus au plus un champ
// propre au domaine (note de plaisir, coût). Ils partagent donc un formulaire
// et une page paramétrés par cette config. Sport, Santé, Nutrition, Finance
// et Lecture gardent leurs formulaires dédiés (champs trop différents).
import type { Domain } from '@/types'

export interface ActivityMetrics {
  [key: string]: unknown
  activity: string
  category: string
  durationMin?: number
  rating?: number // 1 à 5 (Loisirs)
  commits?: number // posé par la synchro GitHub (Développement)
  cost?: number // en euros (Appartement, commandes Amazon)
  interactions?: number // posés par l'import LinkedIn (Développement)
  connections?: number
  videos?: number // posés par l'import YouTube (Loisirs)
  tracks?: number
  messages?: number // posé par l'import Discord (Loisirs)
  energyKwh?: number // posé par la synchro Linky (Appartement)
  cycles?: number // posés par Home Connect (Appartement)
  cycleMin?: number
}

export type ActivityExtraField = 'rating' | 'cost'

export interface ActivityDomainConfig {
  domain: Extract<Domain, 'PERSONAL_DEVELOPMENT' | 'LEISURE' | 'APARTMENT'>
  icon: string
  title: string
  subtitle: string
  formTitle: string
  submitLabel: string
  listTitle: string
  emptyLabel: string
  activityLabel: string
  activityPlaceholder: string
  categories: Record<string, string>
  defaultCategory: string
  // Classes de badge par catégorie (repli : gris).
  categoryBadges: Record<string, string>
  extra?: ActivityExtraField
}

export const PERSONAL_DEVELOPMENT_CONFIG: ActivityDomainConfig = {
  domain: 'PERSONAL_DEVELOPMENT',
  icon: '🧠',
  title: 'Développement personnel',
  subtitle: 'Compétences travaillées et temps investi',
  formTitle: "Nouvelle session d'apprentissage",
  submitLabel: 'Enregistrer la session',
  listTitle: 'Apprentissage récent',
  emptyLabel: "Aucune session d'apprentissage",
  activityLabel: 'Compétence / sujet',
  activityPlaceholder: 'Espagnol, TypeScript, prise de parole…',
  categories: {
    course: 'Cours / formation',
    practice: 'Pratique',
    project: 'Projet',
    content: 'Lecture / vidéo',
    network: 'Réseau',
  },
  defaultCategory: 'practice',
  categoryBadges: {
    course: 'bg-indigo-100 text-indigo-700',
    practice: 'bg-emerald-100 text-emerald-700',
    project: 'bg-amber-100 text-amber-700',
    content: 'bg-blue-100 text-blue-700',
    network: 'bg-rose-100 text-rose-700',
  },
}

export const LEISURE_CONFIG: ActivityDomainConfig = {
  domain: 'LEISURE',
  icon: '🎮',
  title: 'Loisirs',
  subtitle: 'Temps libre et ce qui te fait du bien',
  formTitle: 'Nouvelle activité',
  submitLabel: "Enregistrer l'activité",
  listTitle: 'Activités récentes',
  emptyLabel: 'Aucune activité enregistrée',
  activityLabel: 'Activité',
  activityPlaceholder: 'Concert, jeu de société, randonnée…',
  categories: {
    outing: 'Sortie',
    game: 'Jeu',
    screen: 'Film / série',
    music: 'Musique',
    creative: 'Création',
    shopping: 'Achats',
    other: 'Autre',
  },
  defaultCategory: 'outing',
  categoryBadges: {
    outing: 'bg-orange-100 text-orange-700',
    game: 'bg-indigo-100 text-indigo-700',
    screen: 'bg-rose-100 text-rose-700',
    music: 'bg-blue-100 text-blue-700',
    creative: 'bg-emerald-100 text-emerald-700',
    shopping: 'bg-amber-100 text-amber-700',
  },
  extra: 'rating',
}

export const APARTMENT_CONFIG: ActivityDomainConfig = {
  domain: 'APARTMENT',
  icon: '🏠',
  title: 'Appartement',
  subtitle: 'Ménage, bricolage, améliorations et mesures de la maison',
  formTitle: 'Nouvelle tâche',
  submitLabel: 'Enregistrer la tâche',
  listTitle: 'Tâches récentes',
  emptyLabel: 'Aucune tâche enregistrée',
  activityLabel: 'Tâche',
  activityPlaceholder: 'Aspirateur, fixer une étagère…',
  categories: {
    cleaning: 'Ménage',
    diy: 'Bricolage',
    improvement: 'Amélioration',
    tidying: 'Rangement',
    admin: 'Administratif',
    energy: 'Énergie',
    climate: 'Climat',
  },
  defaultCategory: 'cleaning',
  categoryBadges: {
    cleaning: 'bg-blue-100 text-blue-700',
    diy: 'bg-amber-100 text-amber-700',
    improvement: 'bg-emerald-100 text-emerald-700',
    tidying: 'bg-indigo-100 text-indigo-700',
    energy: 'bg-yellow-100 text-yellow-700',
  },
  extra: 'cost',
}

export function asActivityMetrics(metrics: Record<string, unknown>): ActivityMetrics | null {
  if (typeof metrics.activity === 'string' && typeof metrics.category === 'string') {
    return metrics as ActivityMetrics
  }
  return null
}
