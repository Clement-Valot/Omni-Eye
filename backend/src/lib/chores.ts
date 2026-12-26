// backend/src/lib/chores.ts
//
// Tâches ménagères : une fréquence et la dernière réalisation suffisent à
// savoir quand la suivante est due.
export const CHORE_UNITS = ['jour', 'semaine', 'mois', 'annee', 'besoin'] as const
export type ChoreUnit = (typeof CHORE_UNITS)[number]

export interface StoredChore {
  nom: string
  nombre: number // « toutes les 2 semaines » : nombre 2, unité semaine
  unite: ChoreUnit
  derniere: string | null // null : jamais faite, donc à faire
  conseil: string | null
  lien: string | null // tutoriel
  rappel?: string // échéance déjà notifiée
}

export interface Chore extends Omit<StoredChore, 'rappel'> {
  id: string
  prochaine: string | null
  aFaire: boolean
}

export function nextDue({ derniere, nombre, unite }: Pick<StoredChore, 'derniere' | 'nombre' | 'unite'>): string | null {
  if (derniere === null || unite === 'besoin') return null
  const [year, month, day] = derniere.split('-').map(Number)
  const iso = (date: Date): string => date.toISOString().slice(0, 10)
  if (unite === 'jour' || unite === 'semaine') return iso(new Date(Date.UTC(year, month - 1, day + nombre * (unite === 'jour' ? 1 : 7))))
  const target = month - 1 + nombre * (unite === 'mois' ? 1 : 12)
  // Le 31 devient le dernier jour des mois courts.
  const lastDay = new Date(Date.UTC(year, target + 1, 0)).getUTCDate()
  return iso(new Date(Date.UTC(year, target, Math.min(day, lastDay))))
}

// « Au besoin » : sans échéance, donc jamais réclamée.
export const isDue = (chore: StoredChore, today: string): boolean => chore.unite !== 'besoin' && (nextDue(chore) ?? today) <= today

// Repère de l'échéance en cours : une seule notification chacune.
export const dueMark = (chore: StoredChore): string => nextDue(chore) ?? 'jamais'

// À faire d'abord, de la plus en retard à la prochaine ; une tâche jamais
// faite passe en tête, une tâche « au besoin » à la fin.
export function orderChores(stored: Record<string, StoredChore>, today: string): Chore[] {
  return Object.entries(stored)
    .map(([id, chore]) => {
      const { nom, nombre, unite, derniere, conseil, lien } = chore
      return { id, nom, nombre, unite, derniere, conseil, lien, prochaine: nextDue(chore), aFaire: isDue(chore, today) }
    })
    .sort((a, b) => Number(a.unite === 'besoin') - Number(b.unite === 'besoin') || (a.prochaine ?? '').localeCompare(b.prochaine ?? '') || a.nom.localeCompare(b.nom, 'fr'))
}

// Texte de la notification du matin.
export function reminderText(names: string[]): { title: string; body: string } {
  const shown = names.slice(0, 4).join(', ')
  const others = names.length - 4
  return {
    title: names.length === 1 ? 'Une tâche ménagère à faire' : `${names.length} tâches ménagères à faire`,
    body: others > 0 ? `${shown} et ${others} autre${others > 1 ? 's' : ''}` : shown,
  }
}
