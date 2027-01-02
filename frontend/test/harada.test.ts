import { describe, expect, it } from 'vitest'
import type { HaradaCell } from '../src/types/harada'
import { cellAt, gridProgress, linkKey, progressColor, routineProgress, type LinkTarget } from '../src/utils/harada'
import { adherence } from '../src/utils/programme'
import type { PlannedSession } from '../src/types'
import { clampView, fitScale, zoomAt } from '../src/utils/viewport'

const cell = (changes: Partial<HaradaCell> = {}): HaradaCell => ({ texte: 'Case', mode: 'unique', fait: false, liens: [], ...changes })
const target = (id: string, progress: number): LinkTarget => ({ source: 'action', id, nom: id, domain: 'SPORT', mode: 'unique', progress, to: '/sport' })
const link = (id: string) => ({ source: 'action' as const, id, nom: id })

describe('grille Harada', () => {
  it('place 73 cases différentes sur 81, chaque pilier deux fois', () => {
    const ids = Array.from({ length: 81 }, (_, index) => cellAt(Math.floor(index / 9), index % 9))
    expect(new Set(ids).size).toBe(73)
    expect(ids.filter((id) => id === 'p3')).toHaveLength(2)
    expect(cellAt(4, 4)).toBe('objectif')
    expect([cellAt(3, 3), cellAt(1, 1)]).toEqual(['p0', 'p0'])
    expect([cellAt(4, 5), cellAt(4, 7)]).toEqual(['p4', 'p4'])
    expect(cellAt(8, 8)).toBe('p7-7')
  })

  it('ne note que les cases remplies, et oublie une tâche supprimée', () => {
    const targets = new Map([target('a', 1), target('b', 0.5)].map((item) => [linkKey(item), item]))
    const scores = gridProgress(
      {
        'p0-0': cell({ liens: [link('a'), link('b')] }), // 0,75
        'p0-1': cell({ liens: [link('b'), link('supprimee')] }), // 0,5
        'p1-0': cell({ fait: true }), // 1
        'p2-0': cell({ mode: 'routine', fait: true }), // 0 : rien ne la mesure
      },
      targets,
    )
    expect(scores.get('p0')).toBe(0.625)
    expect([scores.get('p1'), scores.get('p2'), scores.get('p3')]).toEqual([1, 0, null])
    expect(scores.get('objectif')).toBeCloseTo((0.625 + 1 + 0) / 3)
  })

  it("baisse une routine en retard jusqu'à zéro après une période", () => {
    const weekly = (today: string) => routineProgress({ derniere: '2027-01-01', prochaine: '2027-01-08', nombre: 1, unite: 'semaine' }, today)
    expect([weekly('2027-01-02'), weekly('2027-01-08'), weekly('2027-01-15'), weekly('2027-03-01')]).toEqual([1, 1, 0, 0])
    expect(weekly('2027-01-10')).toBeCloseTo(5 / 7)
    expect(routineProgress({ derniere: null, prochaine: null, nombre: 1, unite: 'jour' }, '2027-01-01')).toBe(0)
  })

  it('va du rouge au vert', () => {
    expect([progressColor(0), progressColor(0.65), progressColor(1)]).toEqual(['rgb(220 38 38)', 'rgb(250 204 21)', 'rgb(22 163 74)'])
  })

  it('mesure les séances passées, sans compter celle du jour comme manquée', () => {
    const session = (date: string) => ({ date, titre: date }) as PlannedSession
    const all = ['2027-01-01', '2027-01-03', '2027-01-05', '2027-01-07'].map(session)
    expect(adherence(all, [all[1], all[2], all[3]], '2027-01-05')).toBe(0.5)
    expect(adherence(all, all.slice(2), '2027-01-01')).toBe(1)
    expect(adherence(all, all, '2026-12-31')).toBeNull()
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
