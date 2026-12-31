// frontend/src/components/domain/NotificationCenter.tsx
//
// Bouton « Notifications » et sa liste, par domaine. Une tâche y reste jusqu'à
// ce qu'elle soit faite sur sa page ; une information disparaît une fois lue.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CountBadge } from '@/components/ui/CountBadge'
import { BellIcon } from '@/components/ui/icons'
import { Modal } from '@/components/ui/Modal'
import { useMarkRead } from '@/hooks/useNotifications'
import { DOMAIN_ICONS, DOMAIN_LABELS, NAV_DOMAINS, type Domain } from '@/types'
import type { AppNotification } from '@/utils/notifications'

interface NotificationCenterProps {
  notifications: AppNotification[]
  isLoading: boolean
  isPartial: boolean
}

const pageDomain = (domain: Domain | null): Domain | null => (domain === 'READING' ? 'PERSONAL_DEVELOPMENT' : domain)

function Row({ notification, onOpen }: { notification: AppNotification; onOpen: () => void }) {
  const { kind, title, detail, to } = notification
  return (
    <li>
      <Link
        to={to}
        onClick={onOpen}
        className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-accent/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span
          className={`w-14 shrink-0 rounded-full py-0.5 text-center text-xs font-medium ${
            kind === 'task' ? 'bg-accent/40 text-gray-900' : 'text-gray-600 ring-1 ring-inset ring-gray-300'
          }`}
        >
          {kind === 'task' ? 'Tâche' : 'Info'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium text-gray-900">{title}</span>
          <span className="block break-words text-xs text-gray-600">{detail}</span>
        </span>
        <span aria-hidden className="text-gray-400">
          ›
        </span>
      </Link>
    </li>
  )
}

export function NotificationCenter({ notifications, isLoading, isPartial }: NotificationCenterProps) {
  const [open, setOpen] = useState(false)
  const markRead = useMarkRead()
  const infos = notifications.filter(({ kind }) => kind === 'info')
  const total = notifications.reduce((sum, { count }) => sum + count, infos.length)
  const groups = [...NAV_DOMAINS, null]
    .map((domain) => ({ domain, items: notifications.filter((item) => pageDomain(item.domain) === domain) }))
    .filter(({ items }) => items.length > 0)

  function openNotification({ kind, id }: AppNotification): void {
    if (kind === 'info') markRead.mutate([id])
    setOpen(false)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={total > 0 ? `Notifications : ${total}` : 'Notifications'}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-gray-700 hover:bg-gray-100 lg:min-h-9"
      >
        <BellIcon />
        <span className="hidden sm:inline">Notifications</span>
        <CountBadge count={total} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Notifications">
        {isPartial && <p className="mb-3 text-sm text-red-600">Une partie des notifications n'a pas pu être chargée.</p>}
        {markRead.isError && (
          <p role="alert" className="mb-3 text-sm text-red-600">
            Enregistrement impossible. Réessaie.
          </p>
        )}
        {groups.length === 0 && <p className="py-4 text-sm text-gray-700">{isLoading ? 'Chargement…' : isPartial ? 'Rien à afficher.' : 'Tout est à jour.'}</p>}
        <div className="space-y-5">
          {groups.map(({ domain, items }) => (
            <section key={domain ?? 'autres'} data-accent={domain ?? undefined}>
              <h3 className="mb-1 flex items-center gap-2 border-b-2 border-accent px-3 pb-1.5 text-sm font-semibold text-gray-900">
                {domain && <span aria-hidden>{DOMAIN_ICONS[domain]}</span>}
                {domain ? DOMAIN_LABELS[domain] : 'Autres'}
              </h3>
              <ul>
                {items.map((item) => (
                  <Row key={item.id} notification={item} onOpen={() => openNotification(item)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        {infos.length > 0 && (
          <button type="button" onClick={() => markRead.mutate(infos.map(({ id }) => id))} className="mt-5 min-h-11 px-3 text-sm font-medium text-brand-700 underline">
            Marquer les informations comme lues
          </button>
        )}
      </Modal>
    </>
  )
}
