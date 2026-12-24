import type { PlannedSession } from '@/types'

export type SessionStatus = 'done' | 'missed' | 'today' | 'upcoming'

// Rapproche le programme des séances enregistrées, au jour près : le nom d'une
// séance Garmin ne correspond pas à celui du programme.
export function withStatus(
  planned: PlannedSession[],
  recordedDates: string[],
  today: string,
): Array<PlannedSession & { status: SessionStatus }> {
  const recorded = new Set(recordedDates.map((date) => date.slice(0, 10)))
  return [...planned]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((session) => ({
      ...session,
      status: recorded.has(session.date)
        ? 'done'
        : session.date < today
          ? 'missed'
          : session.date === today
            ? 'today'
            : 'upcoming',
    }))
}
