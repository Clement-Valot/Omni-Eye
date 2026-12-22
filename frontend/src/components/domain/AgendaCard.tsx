// frontend/src/components/domain/AgendaCard.tsx
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { EventList } from '@/components/domain/EventList'
import { useAgenda } from '@/hooks/useIntegrations'
import { addDays, startOfDay } from '@/utils/calendar'

const DAYS = 7

// Absente tant que Google Agenda n'est pas connecté.
export function AgendaCard() {
  const { data } = useAgenda()
  const { days, events } = useMemo(() => {
    const now = new Date()
    const today = startOfDay(now)
    return {
      days: Array.from({ length: DAYS }, (_, i) => addDays(today, i)),
      // À partir de maintenant : les rendez-vous finis ce matin n'aident plus.
      events: data?.eventsBetween(now, addDays(today, DAYS)) ?? [],
    }
  }, [data])
  if (!data?.connected) return null

  return (
    <section aria-label="Agenda">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">Agenda des 7 jours</h2>
        <Link to="/agenda" className="text-sm font-medium text-brand-700 hover:underline">
          Tout l'agenda
        </Link>
      </div>
      <div className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
        <EventList days={days} events={events} empty="Aucun rendez-vous prévu." />
      </div>
    </section>
  )
}
