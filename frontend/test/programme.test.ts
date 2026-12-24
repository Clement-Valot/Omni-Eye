import { describe, expect, it } from 'vitest'
import type { PlannedSession } from '../src/types'
import { withStatus } from '../src/utils/programme'

const session = (date: string): PlannedSession => ({ date, titre: date, dureeMin: 30, intensite: 'low', details: '-' })

describe('programme de Turabdos', () => {
  it('trie les séances et les rapproche de celles enregistrées', () => {
    const planned = ['2026-12-26', '2026-12-22', '2026-12-24', '2026-12-23'].map(session)
    const result = withStatus(planned, ['2026-12-22T00:00:00.000Z', '2026-12-20T00:00:00.000Z'], '2026-12-24')
    expect(result.map(({ date, status }) => [date.slice(8), status])).toEqual([
      ['22', 'done'],
      ['23', 'missed'],
      ['24', 'today'],
      ['26', 'upcoming'],
    ])
  })
})
