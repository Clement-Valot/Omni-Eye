import type { CompletedProgramme, Entry, PlannedSession, SessionBlock } from '@/types'

// Format publié avant les séries à cocher : un seul texte par séance, et un
// bilan commun. Lisible jusqu'à la prochaine publication de Turabdos.
interface LegacyPublication {
  bilan: { resume: string; points: string[] }
  programme: { seances: Array<Omit<PlannedSession, 'blocs'> & { details: string }> }
}

export function plannedSessions(publication: unknown): PlannedSession[] {
  if (publication && typeof publication === 'object' && 'programme' in publication) {
    const { bilan, programme } = publication as LegacyPublication
    return programme.seances.map(({ details, ...session }) => ({
      ...session,
      blocs: [{ nom: 'Séance', series: details.split(/\n\s*\n/).filter((part) => part.trim() !== '') }],
      commentaire: [bilan.resume, ...bilan.points].join('\n'),
    }))
  }
  return (publication as { seances: PlannedSession[] }).seances
}

export const sessionKey = ({ date, titre }: { date: string; titre: string }): string => `${date}|${titre}`

// Désigne une série par son contenu : si Turabdos republie la séance en cours,
// seules les séries inchangées restent cochées.
export function setKeys(blocks: SessionBlock[]): string[][] {
  const seen = new Map<string, number>()
  return blocks.map((block) =>
    block.series.map((texte) => {
      const base = `${block.nom}|${texte}`
      const rank = seen.get(base) ?? 0
      seen.set(base, rank + 1)
      return `${base}|${rank}`
    }),
  )
}

export function completedProgramme(entry: Entry): CompletedProgramme | undefined {
  return entry.metrics.programme as CompletedProgramme | undefined
}

// Séances encore à faire, dans l'ordre à proposer : d'abord aujourd'hui et la
// suite, puis celles qui ont été manquées, la plus récente en tête.
export function pendingSessions(planned: PlannedSession[], entries: Entry[], today: string): PlannedSession[] {
  const done = new Set(entries.flatMap((entry) => completedProgramme(entry) ?? []).map(sessionKey))
  const pending = planned.filter((session) => !done.has(sessionKey(session)))
  return [
    ...pending.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
    ...pending.filter((s) => s.date < today).sort((a, b) => b.date.localeCompare(a.date)),
  ]
}

// Une séance du jour pas encore faite n'est pas manquée.
export function adherence(planned: PlannedSession[], pending: PlannedSession[], today: string): number | null {
  const missed = pending.filter(({ date }) => date < today).length
  const due = planned.filter(({ date }) => date < today).length
  const doneEarly = planned.length - due - (pending.length - missed)
  return due + doneEarly === 0 ? null : 1 - missed / (due + doneEarly)
}
