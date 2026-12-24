import { describe, expect, it } from 'vitest'
import type { Entry, PlannedSession } from '../src/types'
import { pendingSessions, plannedSessions, setKeys } from '../src/utils/programme'

const session = (date: string): PlannedSession => ({ date, titre: 'Force', dureeMin: 30, intensite: 'low', blocs: [] })
const done = (date: string) => ({ metrics: { programme: { date, titre: 'Force', blocs: [] } } }) as unknown as Entry

describe('programme de Turabdos', () => {
  it('écarte les séances terminées et propose la prochaine avant les manquées', () => {
    const planned = ['2026-12-28', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map(session)
    const garmin = { metrics: { activity: 'Vélo' } } as unknown as Entry
    const pending = pendingSessions(planned, [done('2026-12-22'), garmin], '2026-12-24')
    expect(pending.map((s) => s.date.slice(8))).toEqual(['24', '28', '23', '21'])
  })

  it('distingue des séries identiques et reconnaît une série inchangée', () => {
    const before = setKeys([{ nom: 'Squat', series: ['60 kg x 6', '60 kg x 6'] }])
    const after = setKeys([{ nom: 'Échauffement', series: ['Vélo'] }, { nom: 'Squat', series: ['60 kg x 6'] }])
    expect(new Set(before[0]).size).toBe(2)
    expect(after[1][0]).toBe(before[0][0])
  })

  it("lit une publication à l'ancien format", () => {
    const [legacy] = plannedSessions({
      bilan: { resume: 'Reprise', points: ['Dors'] },
      programme: { objectif: 'x', seances: [{ date: '2026-12-26', titre: 'A', dureeMin: 5, intensite: 'low', details: 'Vélo\n\n1. Squat' }] },
    })
    expect(legacy.blocs).toEqual([{ nom: 'Séance', series: ['Vélo', '1. Squat'] }])
    expect(legacy.commentaire).toBe('Reprise\nDors')
  })
})
