// frontend/src/pages/AgendaPage.tsx
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EventDetails } from '@/components/domain/EventDetails'
import { EventList } from '@/components/domain/EventList'
import { MonthView } from '@/components/domain/MonthView'
import { TimeGridView } from '@/components/domain/TimeGridView'
import { EVENT_COLORS } from '@/components/domain/eventColors'
import { Modal } from '@/components/ui/Modal'
import { useAgenda } from '@/hooks/useIntegrations'
import {
  addDays,
  CALENDAR_VIEWS,
  periodLabel,
  shift,
  startOfDay,
  VIEW_LABELS,
  visibleDays,
  type CalendarView,
} from '@/utils/calendar'
import { localIsoDate } from '@/utils/date'
import type { CalendarEvent } from '@/utils/ics'

function parseDay(value: string | null): Date {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '') ?? []
  return y ? new Date(Number(y), Number(m) - 1, Number(d)) : startOfDay(new Date())
}

const NAV_BUTTON =
  'inline-flex h-10 items-center justify-center rounded-lg border border-gray-300 bg-surface px-3 text-sm font-medium text-gray-700 hover:bg-gray-50'

export function AgendaPage() {
  const { data, isLoading, isError } = useAgenda()
  const [selected, setSelected] = useState<CalendarEvent | null>(null)

  // Vue et date dans l'URL : le bouton retour et le rechargement les gardent.
  const [params, setParams] = useSearchParams()
  const view = CALENDAR_VIEWS.find((v) => v === params.get('view')) ?? 'month'
  const day = localIsoDate(parseDay(params.get('date')))
  const date = useMemo(() => parseDay(day), [day])
  const show = (nextView: CalendarView, nextDate: Date, replace = true) =>
    setParams({ view: nextView, date: localIsoDate(nextDate) }, { replace })
  const openDay = (target: Date) => show('day', target, false)

  const days = useMemo(() => visibleDays(view, date), [view, date])
  const events = useMemo(
    () => data?.eventsBetween(days[0], addDays(days[days.length - 1], 1)) ?? [],
    [data, days],
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">📅 Agenda</h1>
        <p className="mt-1 text-sm text-gray-500">Tous tes rendez-vous Google, passés et à venir.</p>
      </div>

      {isLoading && <p className="text-sm text-gray-500">Chargement…</p>}
      {isError && (
        <p role="alert" className="text-sm text-red-600">
          Agenda illisible pour le moment. Vérifie son adresse dans{' '}
          <Link to="/integrations" className="font-medium underline">
            Connexions
          </Link>
          .
        </p>
      )}
      {data && !data.connected && (
        <div className="rounded-xl bg-surface p-6 shadow-sm ring-1 ring-gray-100">
          <p className="text-sm text-gray-600">Google Agenda n'est pas encore connecté.</p>
          <Link to="/integrations" className="btn-primary mt-4 inline-block px-4 py-2">
            Connecter mon agenda
          </Link>
        </div>
      )}

      {data?.connected && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => show(view, new Date())} className={NAV_BUTTON}>
                Aujourd'hui
              </button>
              <button
                type="button"
                onClick={() => show(view, shift(view, date, -1))}
                aria-label="Période précédente"
                className={NAV_BUTTON}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => show(view, shift(view, date, 1))}
                aria-label="Période suivante"
                className={NAV_BUTTON}
              >
                ›
              </button>
            </div>
            <div role="radiogroup" aria-label="Vue du calendrier" className="inline-flex rounded-lg bg-gray-100 p-1">
              {CALENDAR_VIEWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={view === option}
                  onClick={() => show(option, date)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    view === option ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {VIEW_LABELS[option]}
                </button>
              ))}
            </div>
            <h2 aria-live="polite" className="w-full text-lg font-semibold text-gray-900 first-letter:uppercase">
              {periodLabel(view, date)}
            </h2>
          </div>

          {view === 'month' && (
            <MonthView
              days={days}
              month={date.getMonth()}
              events={events}
              onSelect={setSelected}
              onOpenDay={openDay}
            />
          )}
          {view === 'day' && (
            <TimeGridView days={days} events={events} onSelect={setSelected} onOpenDay={openDay} />
          )}
          {view === 'week' && (
            <>
              {/* Sept colonnes sont illisibles sur un téléphone : liste à la place. */}
              <div className="hidden md:block">
                <TimeGridView days={days} events={events} onSelect={setSelected} onOpenDay={openDay} />
              </div>
              <div className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100 md:hidden">
                <EventList
                  days={days}
                  events={events}
                  empty="Aucun rendez-vous cette semaine."
                  onSelect={setSelected}
                />
              </div>
            </>
          )}

          {data.names.length > 1 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {data.names.map((name, i) => (
                <li key={i} className="flex items-center gap-2 text-xs text-gray-600">
                  <span aria-hidden="true" className={`h-2 w-2 rounded-full ${EVENT_COLORS[i].dot}`} />
                  {name}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected?.title ?? ''}>
        {selected && <EventDetails event={selected} />}
      </Modal>
    </div>
  )
}
