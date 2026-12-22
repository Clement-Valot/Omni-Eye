// frontend/src/components/domain/EventList.tsx
import { EVENT_COLORS } from '@/components/domain/eventColors'
import { dayLabel, eventsOfDay, timeLabel } from '@/utils/calendar'
import type { CalendarEvent } from '@/utils/ics'

interface EventListProps {
  days: Date[]
  events: CalendarEvent[]
  empty: string
  onSelect?: (event: CalendarEvent) => void
}

// Rendez-vous jour par jour ; les jours vides sont omis.
export function EventList({ days, events, empty, onSelect }: EventListProps) {
  const filled = days
    .map((day) => ({ day, items: eventsOfDay(events, day) }))
    .filter(({ items }) => items.length > 0)
  if (filled.length === 0) return <p className="text-sm text-gray-500">{empty}</p>

  return (
    <div className="space-y-4">
      {filled.map(({ day, items }) => (
        <div key={day.getTime()}>
          <h3 className="text-xs font-medium text-gray-500 first-letter:uppercase">{dayLabel(day)}</h3>
          <ul className="mt-1 divide-y divide-gray-100">
            {items.map((event) => {
              const content = (
                <>
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${EVENT_COLORS[event.calendar].dot}`}
                  />
                  <span className="w-24 shrink-0 text-sm tabular-nums text-gray-500">{timeLabel(event)}</span>
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium text-gray-800">{event.title}</span>
                    {event.location && (
                      <span className="block break-words text-xs text-gray-500">{event.location}</span>
                    )}
                  </span>
                </>
              )
              return (
                <li key={event.id}>
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(event)}
                      className="flex w-full gap-3 rounded-lg py-2.5 text-left hover:bg-gray-50"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex gap-3 py-2">{content}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
