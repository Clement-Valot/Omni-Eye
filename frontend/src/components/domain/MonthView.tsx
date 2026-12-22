// frontend/src/components/domain/MonthView.tsx
import { EVENT_COLORS } from '@/components/domain/eventColors'
import { eventsOfDay, isBanner } from '@/utils/calendar'
import { localIsoDate } from '@/utils/date'
import type { CalendarEvent } from '@/utils/ics'

const MAX_VISIBLE = 3

interface MonthViewProps {
  days: Date[]
  month: number
  events: CalendarEvent[]
  onSelect: (event: CalendarEvent) => void
  onOpenDay: (day: Date) => void
}

export function MonthView({ days, month, events, onSelect, onOpenDay }: MonthViewProps) {
  const today = localIsoDate()
  return (
    <div className="overflow-hidden rounded-xl bg-surface shadow-sm ring-1 ring-gray-200">
      <div aria-hidden="true" className="grid grid-cols-7 border-b border-gray-200">
        {days.slice(0, 7).map((day) => (
          <div key={day.getTime()} className="py-2 text-center text-xs font-medium text-gray-500">
            {day.toLocaleDateString('fr-FR', { weekday: 'short' })}
          </div>
        ))}
      </div>
      <div className="-mb-px -mr-px grid grid-cols-7">
        {days.map((day) => {
          const items = eventsOfDay(events, day)
          const isToday = localIsoDate(day) === today
          // La ligne « +n » prend la place d'un événement.
          const shown = items.length > MAX_VISIBLE ? items.slice(0, MAX_VISIBLE - 1) : items
          const label = day.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <div
              key={day.getTime()}
              className={`relative flex min-h-16 min-w-0 flex-col gap-0.5 border-b border-r border-gray-200 p-1 sm:min-h-28 ${
                day.getMonth() === month ? '' : 'bg-gray-50'
              }`}
            >
              {/* La zone cliquable couvre la case ; les événements passent devant. */}
              <button
                type="button"
                onClick={() => onOpenDay(day)}
                aria-current={isToday ? 'date' : undefined}
                aria-label={`${label}, ${items.length} ${items.length > 1 ? 'événements' : 'événement'}`}
                className="self-center rounded-full after:absolute after:inset-0 after:content-[''] sm:self-start"
              >
                <span
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs ${
                    isToday
                      ? 'bg-brand-600 font-semibold text-white'
                      : day.getMonth() === month
                        ? 'text-gray-700'
                        : 'text-gray-400'
                  }`}
                >
                  {day.getDate()}
                </span>
              </button>
              <div aria-hidden="true" className="flex justify-center gap-1 sm:hidden">
                {items.slice(0, MAX_VISIBLE).map((event) => (
                  <span key={event.id} className={`h-1.5 w-1.5 rounded-full ${EVENT_COLORS[event.calendar].dot}`} />
                ))}
              </div>
              <div className="hidden flex-col gap-0.5 sm:flex">
                {shown.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(event)}
                    title={event.title}
                    className={`relative z-[1] truncate rounded px-1.5 py-0.5 text-left text-xs hover:brightness-95 ${EVENT_COLORS[event.calendar].block}`}
                  >
                    {!isBanner(event) && (
                      <span className="mr-1 tabular-nums opacity-75">
                        {event.start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                    {event.title}
                  </button>
                ))}
                {items.length > shown.length && (
                  <span className="px-1.5 text-xs text-gray-500">+{items.length - shown.length} autres</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
