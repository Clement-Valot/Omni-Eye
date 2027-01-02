import { describe, expect, it } from 'vitest'
import type { AgentAction, BankConnection, Chore, PlannedSession, PortfolioLine, Todo } from '../src/types'
import type { DomainTask } from '../src/types/harada'
import type { Food, Nutrition, Recipe } from '../src/types/nutrition'
import { buildNotifications, tasksByDomain } from '../src/utils/notifications'

const TODAY = '2027-03-07' // dimanche
const as = <T>(value: unknown): T => value as T
const chore = (nom: string, aFaire: boolean) => as<Chore>({ id: nom, nom, aFaire })
const session = (titre: string, date: string) => as<PlannedSession>({ titre, date })
const bank = (changes: object) => as<BankConnection>({ id: 'b', aspspName: 'Banque Test', status: 'ACTIVE', validUntil: '2027-06-01T00:00:00Z', lastSyncedAt: '2027-03-01', ...changes })
const line = (cours: number | null) => as<PortfolioLine>({ valeur: 'Société Test', cours, seuil: { sens: 'baisse', prix: 10 } })
const only = (sources: Parameters<typeof buildNotifications>[0], today = TODAY) => buildNotifications(sources, today)

describe('notifications', () => {
  it('regroupe les tâches et ne garde que ce qui est à faire', () => {
    const [menage, travaux] = only({
      chores: [chore('Vitres', true), chore('Sols', true), chore('Four', true), chore('Draps', true), chore('Frigo', false)],
      todos: [as<Todo>({ texte: 'Peindre', fait: false }), as<Todo>({ texte: 'Percer', fait: true })],
    })
    expect(menage).toMatchObject({ kind: 'task', domain: 'APARTMENT', title: '4 tâches ménagères', detail: 'Vitres, Sols, Four et 1 de plus', count: 4 })
    expect(travaux).toMatchObject({ title: '1 action travaux et décoration', count: 1 })
  })

  it('range les actions de la grille dans leur domaine', () => {
    const task = (nom: string, domaine: string, aFaire: boolean) => as<DomainTask>({ nom, domaine, aFaire })
    const all = only({ domainTasks: [task('Lire', 'LEISURE', true), task('Marcher', 'HEALTH', true), task('Dormir', 'HEALTH', false)] })
    expect(all.map(({ domain, detail, to }) => [domain, detail, to])).toEqual([['HEALTH', 'Marcher', '/health'], ['LEISURE', 'Lire', '/leisure']])
    expect(only({ routines: [{ nom: 'Bilan', domaine: 'BUSINESS' }] })).toMatchObject([{ kind: 'task', domain: 'BUSINESS', title: '1 routine à faire', to: '/business' }])
  })

  it('ignore les séances à venir, garde les manquées', () => {
    const [seances] = only({ sessions: [session('Jambes', '2027-03-08'), session('Dos', TODAY), session('Bras', '2027-03-01')] })
    expect(seances).toMatchObject({ detail: 'Dos, Bras', count: 2, to: '/sport' })
  })

  it('demande de reconnecter une banque expirée, signale seulement une panne', () => {
    expect(only({ banks: [bank({})] })).toEqual([])
    expect(only({ banks: [bank({ status: 'PENDING', validUntil: null })] })).toEqual([])
    expect(only({ banks: [bank({ validUntil: '2027-03-06T12:00:00Z' })] })[0]).toMatchObject({ kind: 'task', count: 1 })
    expect(only({ banks: [bank({ status: 'ERROR' })] })[0]).toMatchObject({ kind: 'info', count: 0 })
  })

  it('change d’identifiant quand une panne se reproduit', () => {
    const failure = { provider: 'garmin', name: 'Garmin', domain: 'SPORT' as const }
    const [first] = only({ failures: [{ ...failure, lastSyncedAt: '2027-03-01' }] })
    const [second] = only({ failures: [{ ...failure, lastSyncedAt: '2027-03-05' }] })
    expect(first.id).not.toBe(second.id)
  })

  it('informe des seuils atteints', () => {
    expect(only({ lines: [line(11), line(null)] })).toEqual([])
    expect(only({ lines: [line(9)] })[0]).toMatchObject({ kind: 'info', title: 'Seuil de vente atteint : Société Test' })
  })

  it('compte les courses comme une seule tâche, et rappelle le batch cooking le dimanche', () => {
    const nutrition = as<Nutrition>({
      aliments: ['riz', 'lentilles'].map((id) => as<Food>({ id, nom: id })),
      recettes: [as<Recipe>({ id: 'r', nom: 'Dahl', batch: true, personnes: 1, ingredients: [{ aliment: 'riz', grammes: 80 }, { aliment: 'lentilles', grammes: 80 }] })],
      repas: [{ id: 'm', date: '2027-03-08', moment: 'midi', recette: 'r', libre: null, personnes: 1 }],
      courses: [],
    })
    const [courses, batch] = only({ nutrition })
    expect(courses).toMatchObject({ kind: 'task', count: 1, detail: 'Semaine prochaine : 2 articles à prendre' })
    expect(batch).toMatchObject({ kind: 'info', detail: 'Dahl' })
    expect(only({ nutrition }, '2027-03-06')).toHaveLength(1)
  })

  it('additionne les tâches par domaine, sans les informations', () => {
    const all = only({
      chores: [chore('Vitres', true), chore('Sols', true)],
      todos: [as<Todo>({ texte: 'Peindre', fait: false })],
      actions: [as<AgentAction>({ titre: 'Comparer', etapes: [] })],
      lines: [line(9)],
    })
    expect(tasksByDomain(all)).toEqual({ APARTMENT: 3, FINANCE: 1 })
  })
})
