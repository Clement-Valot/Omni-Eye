// frontend/src/components/ui/Modal.tsx
//
// Fenêtre de saisie basée sur <dialog> natif + showModal() : couche
// supérieure, piège à focus, fermeture par Échap et inertie du reste de la
// page fournis par le navigateur, sans dépendance. Sur mobile : panneau
// ancré en bas (bottom sheet) ; à partir de sm : fenêtre centrée.
import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean // graphiques et frises, au lieu d'un formulaire
}

export function Modal({ open, onClose, title, children, wide = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // Bloque le scroll de la page derrière (iOS scrolle sinon le fond).
      document.documentElement.style.overflow = 'hidden'
    } else if (!open && dialog.open) {
      dialog.close()
    }
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      // Échap déclenche « cancel » puis ferme le dialog : on resynchronise l'état React.
      onClose={onClose}
      // Clic sur le fond (la cible est alors le <dialog> lui-même, pas son contenu).
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-surface p-0 text-gray-900 shadow-xl backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:max-h-[85dvh] sm:rounded-2xl ${wide ? 'sm:max-w-5xl' : 'sm:max-w-lg'}`}
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <h2 id="modal-title" className="text-base font-semibold text-gray-900">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="Fermer">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5">
            {children}
          </div>
        </div>
      )}
    </dialog>
  )
}
