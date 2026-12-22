// frontend/src/components/domain/AgendaCard.tsx
import { useAgenda } from '@/hooks/useIntegrations'
import { dayLabel, groupByDay, timeLabel } from '@/utils/agenda'

const DAYS = 7

// Absente tant que Google Agenda n'est pas connecté.
export function AgendaCard() {
  const { data } = useAgenda()
  if (!data?.connected) return null
  const days = groupByDay(data.events, DAYS)

  return (
    <section aria-label="Agenda">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">Agenda des 7 jours</h2>
      <div className="space-y-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
        {data.error && (
          <p role="alert" className="text-sm text-red-600">
            {data.error}
          </p>
        )}
        {days.length === 0 && !data.error && <p className="text-sm text-gray-500">Aucun rendez-vous prévu.</p>}
        {days.map(({ day, events }) => (
          <div key={day}>
            <h3 className="text-xs font-medium text-gray-500 first-letter:uppercase">{dayLabel(day)}</h3>
            <ul className="mt-1 divide-y divide-gray-100">
              {events.map((event) => (
                <li key={event.id} className="flex gap-4 py-2">
                  <span className="w-28 shrink-0 text-sm tabular-nums text-gray-500">{timeLabel(event)}</span>
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-gray-800">{event.title}</p>
                    {event.location && <p className="break-words text-xs text-gray-500">{event.location}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
