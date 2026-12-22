// frontend/src/components/domain/EventDetails.tsx
import type { ReactNode } from 'react'
import { EVENT_COLORS } from '@/components/domain/eventColors'
import { whenLabel } from '@/utils/calendar'
import type { Attendee, CalendarEvent } from '@/utils/ics'

const STATUS_LABELS: Record<Attendee['status'], string> = {
  accepted: 'accepté',
  declined: 'refusé',
  tentative: 'peut-être',
  pending: 'sans réponse',
}

const LINK = 'break-all text-brand-700 underline'

// Google met du HTML dans les descriptions, parfois écrites par d'autres :
// seul le texte est gardé, rien n'est injecté dans la page.
function plainText(value: string): string {
  if (!/<[a-z][^>]*>/i.test(value)) return value
  const html = value.replace(/<br\s*\/?>|<\/(p|div|li|ul|ol|h\d)>/gi, '\n')
  const body = new DOMParser().parseFromString(html, 'text/html').body
  return (body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
}

function withLinks(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className={LINK}>
        {part}
      </a>
    ) : (
      part
    ),
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-gray-800">{children}</dd>
    </div>
  )
}

export function EventDetails({ event }: { event: CalendarEvent }) {
  const description = event.description && plainText(event.description)
  return (
    <dl className="space-y-4">
      <Row label="Quand">
        <span className="block first-letter:uppercase">{whenLabel(event)}</span>
        {event.recurring && <span className="block text-gray-500">Se répète</span>}
        {event.tentative && <span className="block text-gray-500">À confirmer</span>}
      </Row>
      {event.location && <Row label="Lieu">{withLinks(event.location)}</Row>}
      {event.meetingUrl && (
        <Row label="Visioconférence">
          <a href={event.meetingUrl} target="_blank" rel="noreferrer" className={LINK}>
            {event.meetingUrl}
          </a>
        </Row>
      )}
      {description && <Row label="Description">{withLinks(description)}</Row>}
      {event.organizer && <Row label="Organisateur">{event.organizer}</Row>}
      {event.attendees.length > 0 && (
        <Row label="Participants">
          <ul className="space-y-1">
            {event.attendees.map((attendee, i) => (
              <li key={i}>
                {attendee.name} <span className="text-gray-500">({STATUS_LABELS[attendee.status]})</span>
              </li>
            ))}
          </ul>
        </Row>
      )}
      <Row label="Agenda">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${EVENT_COLORS[event.calendar].dot}`} />
          {event.calendarName}
        </span>
      </Row>
    </dl>
  )
}
