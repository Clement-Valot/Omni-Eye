// frontend/src/components/domain/TimeGridView.tsx
import { useEffect, useRef } from 'react'
import { EVENT_COLORS } from '@/components/domain/eventColors'
import { eventsOfDay, isBanner, placeEvents, timeLabel } from '@/utils/calendar'
import { localIsoDate } from '@/utils/date'
import type { CalendarEvent } from '@/utils/ics'

const HOUR_PX = 48
const FIRST_HOUR_SHOWN = 7
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

interface TimeGridViewProps {
  days: Date[] // sept jours, ou un seul
  events: CalendarEvent[]
  onSelect: (event: CalendarEvent) => void
  onOpenDay: (day: Date) => void
}

export function TimeGridView({ days, events, onSelect, onOpenDay }: TimeGridViewProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    scroller.current?.scrollTo({ top: FIRST_HOUR_SHOWN * HOUR_PX - 12 })
  }, [])

  const now = new Date()
  const today = localIsoDate(now)
  const columns = { gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }
  const banners = days.map((day) => eventsOfDay(events, day).filter(isBanner))

  return (
    <div
      ref={scroller}
      className="max-h-[70dvh] overflow-y-auto rounded-xl bg-surface shadow-sm ring-1 ring-gray-200 scrollbar-thin"
    >
      <div className="sticky top-0 z-[3] border-b border-gray-200 bg-surface">
        {days.length > 1 && (
          <div className="grid" style={columns}>
            <span />
            {days.map((day) => (
              <button
                key={day.getTime()}
                type="button"
                onClick={() => onOpenDay(day)}
                aria-current={localIsoDate(day) === today ? 'date' : undefined}
                className={`py-2 text-center text-xs font-medium hover:bg-gray-50 ${
                  localIsoDate(day) === today ? 'text-brand-700' : 'text-gray-500'
                }`}
              >
                {day.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}
              </button>
            ))}
          </div>
        )}
        {banners.some((items) => items.length > 0) && (
          <div className="grid max-h-32 overflow-y-auto py-1" style={columns}>
            <span className="pr-2 text-right text-xs text-gray-500">Jour</span>
            {banners.map((items, i) => (
              <div key={days[i].getTime()} className="min-w-0 space-y-0.5 px-0.5">
                {items.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(event)}
                    title={event.title}
                    className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-xs ${EVENT_COLORS[event.calendar].block}`}
                  >
                    {event.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid" style={columns}>
        <div aria-hidden="true">
          {HOURS.map((hour) => (
            <div key={hour} style={{ height: HOUR_PX }} className="relative">
              {hour > 0 && (
                <span className="absolute -top-2 right-2 text-xs tabular-nums text-gray-500">{hour} h</span>
              )}
            </div>
          ))}
        </div>
        {days.map((day) => (
          <div key={day.getTime()} className="relative border-l border-gray-200">
            {HOURS.map((hour) => (
              <div key={hour} style={{ height: HOUR_PX }} className="border-b border-gray-100" />
            ))}
            {placeEvents(events, day).map(({ event, startMinute, endMinute, column, columns: count }) => (
              <button
                key={event.id}
                type="button"
                onClick={() => onSelect(event)}
                title={event.title}
                style={{
                  top: (startMinute / 60) * HOUR_PX,
                  height: ((endMinute - startMinute) / 60) * HOUR_PX,
                  left: `${(column / count) * 100}%`,
                  width: `${100 / count}%`,
                }}
                className={`absolute z-[1] flex flex-col overflow-hidden rounded border border-surface px-1.5 py-0.5 text-left text-xs leading-tight hover:brightness-95 ${EVENT_COLORS[event.calendar].block}`}
              >
                <span className="break-words font-medium">{event.title}</span>
                <span className="tabular-nums opacity-75">{timeLabel(event)}</span>
              </button>
            ))}
            {localIsoDate(day) === today && (
              <div
                aria-hidden="true"
                style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_PX }}
                className="pointer-events-none absolute inset-x-0 z-[2] border-t-2 border-red-500"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
