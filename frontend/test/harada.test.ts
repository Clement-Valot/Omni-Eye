import { describe, expect, it } from 'vitest'
import type { DomainTask, HaradaCell, JournalEntry, RoutineFrequency } from '../src/types/harada'
import { cellAt, countLabel, dueRoutines, gridStates, guessFrequency, ownTasks, pillarDomain, progressColor, routineLabel, yearlyTarget, type LinkTarget } from '../src/utils/harada'
import { clampView, fitScale, zoomAt } from '../src/utils/viewport'

const TODAY = '2027-03-10' // mercredi
const cell = (changes: Partial<HaradaCell> = {}): HaradaCell => ({ texte: 'Case', mode: 'unique', fait: false, liens: [], ...changes })
const routine = (fois: number, unite: RoutineFrequency['unite'], nombre = 1) => cell({ mode: 'routine', frequence: { fois, nombre, unite } })
const target = (id: string, done: boolean): LinkTarget => ({ source: 'action', id, nom: id, domain: 'SPORT', done, to: '/sport' })
const link = (id: string) => ({ source: 'action' as const, id, nom: id })
const done = (id: string, ...dates: string[]): JournalEntry[] => dates.map((date, index) => ({ id: `${id}${index}`, cible: `routine|${id}`, date, texte: null }))
const sources = { targets: [] as LinkTarget[], tasks: [] as DomainTask[], journal: [] as JournalEntry[], today: TODAY }

describe('grille Harada', () => {
  it('place 73 cases différentes sur 81, chaque pilier deux fois', () => {
    const ids = Array.from({ length: 81 }, (_, index) => cellAt(Math.floor(index / 9), index % 9))
    expect(new Set(ids).size).toBe(73)
    expect(ids.filter((id) => id === 'p3')).toHaveLength(2)
    expect([cellAt(4, 4), cellAt(3, 3), cellAt(1, 1), cellAt(8, 8)]).toEqual(['objectif', 'p0', 'p0', 'p7-7'])
  })

  it('mesure une action unique par ses tâches finies, sans compter une tâche supprimée', () => {
    const { cells, scores } = gridStates(
      { 'p0-0': cell({ liens: [link('a'), link('b'), link('supprimee')] }), 'p0-1': cell(), 'p1-0': cell({ fait: true }) },
      { ...sources, targets: [target('a', true), target('b', false)] },
    )
    expect(cells.get('p0-0')).toMatchObject({ progress: 0.5, done: 1, total: 2 })
    expect(['p0-0', 'p0-1', 'p1-0'].map((id) => countLabel(cells.get(id)!))).toEqual(['1/2 tâches', '0 tâche', 'Fait'])
    expect([scores.get('p0'), scores.get('p1'), scores.get('p2')]).toEqual([0.25, 1, null])
    expect(scores.get('objectif')).toBe(0.625)
  })

  it("mesure une routine sur l'année complète", () => {
    expect([routine(1, 'jour'), routine(1, 'semaine'), routine(1, 'mois'), routine(1, 'mois', 2), routine(2, 'mois')].map(({ frequence }) => yearlyTarget(frequence!))).toEqual([365, 52, 12, 6, 24])
    const state = gridStates({ 'p0-0': routine(1, 'semaine') }, { ...sources, journal: done('p0-0', '2026-12-30', '2027-01-04', '2027-03-09') }).cells.get('p0-0')!
    expect(state).toMatchObject({ done: 2, total: 52, routine: { inPeriod: 1 } })
    expect(state.progress).toBeCloseTo(2 / 52)
    const many = gridStates({ 'p0-0': routine(1, 'annee') }, { ...sources, journal: done('p0-0', '2027-01-04', '2027-03-09') })
    expect(many.cells.get('p0-0')!.progress).toBe(1)
  })

  it('réclame une routine tant que sa période n’est pas remplie', () => {
    const due = (item: HaradaCell, ...dates: string[]) => dueRoutines({ p0: cell({ texte: 'Sport' }), 'p0-0': item }, { ...sources, journal: done('p0-0', ...dates) }).length
    expect([due(routine(1, 'jour'), '2027-03-09'), due(routine(1, 'jour'), TODAY)]).toEqual([1, 0])
    expect([due(routine(1, 'semaine'), '2027-03-07'), due(routine(1, 'semaine'), '2027-03-08')]).toEqual([1, 0])
    expect([due(routine(2, 'mois'), '2027-03-01'), due(routine(2, 'mois'), '2027-03-01', '2027-03-01')]).toEqual([1, 0])
    expect([due(routine(1, 'mois', 2), '2027-01-31'), due(routine(1, 'mois', 2), '2027-02-01')]).toEqual([1, 0])
    expect(due(cell())).toBe(0)
  })

  it('devine la fréquence dans le texte', () => {
    const guess = (texte: string) => {
      const frequence = guessFrequency(texte)
      return frequence && [frequence.fois, frequence.nombre, frequence.unite]
    }
    expect(guess('Ranger tous les soirs')).toEqual([1, 1, 'jour'])
    expect(guess('2 concerts par mois')).toEqual([2, 1, 'mois'])
    expect(guess('1 randonnée tous les 2 mois')).toEqual([1, 2, 'mois'])
    expect(guess('Bilan hebdomadaire')).toEqual([1, 1, 'semaine'])
    expect(guess('Appeler chaque année')).toEqual([1, 1, 'annee'])
    expect([guess('Lire la presse'), guess('Ranger les 3 journaux'), guess('Dormir dans les mois froids')]).toEqual([null, null, null])
    expect([routineLabel({ fois: 2, nombre: 1, unite: 'mois' }), routineLabel({ fois: 1, nombre: 2, unite: 'mois' })]).toEqual(['2 fois par mois', 'Tous les 2 mois'])
  })

  it("reprend la tâche répétée d'une routine d'avant les fréquences", () => {
    const task = { id: 't', nom: 'Arroser', domaine: 'APARTMENT', frequence: { nombre: 1, unite: 'mois' }, derniere: '2027-02-03', prochaine: '2027-03-03', aFaire: true } as DomainTask
    const grid = { 'p0-0': cell({ mode: 'routine', liens: [link('t')] }) }
    expect(gridStates(grid, { ...sources, tasks: [task] }).cells.get('p0-0')).toMatchObject({ done: 1, total: 12 })
    expect(ownTasks(grid, [task])).toEqual([])
    expect(ownTasks({}, [task])).toEqual([task])
  })

  it('associe un pilier au domaine choisi, sinon à celui qu’il nomme', () => {
    expect(['Santé', 'Logement', 'Business & projets', 'Développement personnel', 'Amitié'].map((texte) => pillarDomain(cell({ texte })))).toEqual([
      'HEALTH', 'APARTMENT', 'BUSINESS', 'PERSONAL_DEVELOPMENT', null,
    ])
    expect(pillarDomain(cell({ texte: 'Santé', domaine: 'SPORT' }))).toBe('SPORT')
  })

  it('va du rouge au vert', () => {
    expect([progressColor(0), progressColor(0.65), progressColor(1)]).toEqual(['rgb(220 38 38)', 'rgb(250 204 21)', 'rgb(22 163 74)'])
  })
})

describe('fenêtre zoomable', () => {
  const size = { width: 400, height: 500 }
  it('montre tout le plan, centré, au plus petit zoom', () => {
    expect(clampView({ x: -50, y: 0, scale: 0 }, size, 1000)).toEqual({ x: 0, y: 50, scale: 0.4 })
    expect(fitScale(size, 1000)).toBe(0.4)
  })

  it('garde le point visé en place, sans dépasser les bords', () => {
    const view = zoomAt({ x: -300, y: -250, scale: 1 }, 2, { x: 200, y: 250 }, size, 1000)
    expect(view).toEqual({ x: -800, y: -750, scale: 2 })
    expect(clampView({ x: 30, y: -9000, scale: 1 }, size, 1000)).toEqual({ x: 0, y: -500, scale: 1 })
  })
})
