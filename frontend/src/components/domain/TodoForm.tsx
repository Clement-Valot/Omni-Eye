// frontend/src/components/domain/TodoForm.tsx
import { useId, useState, type FormEvent } from 'react'
import { useRemoveTodo, useSaveTodo } from '@/hooks/useTodos'
import type { Todo } from '@/types'
import { toLink } from '@/utils/todos'

interface TodoFormProps {
  todo?: Todo // absent : nouvel élément
  room?: string // pièce proposée
  rooms: string[]
  onClose: () => void
}

export function TodoForm({ todo, room, rooms, onClose }: TodoFormProps) {
  const save = useSaveTodo()
  const remove = useRemoveTodo()
  const listId = useId()
  const [texte, setTexte] = useState(todo?.texte ?? '')
  const [piece, setPiece] = useState(todo?.piece ?? room ?? '')
  const [lien, setLien] = useState(todo?.lien ?? '')
  const error = save.error ?? remove.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      { id: todo?.id, todo: { texte: texte.trim(), piece: piece.trim(), lien: toLink(lien) } },
      {
        onSuccess: () => {
          if (todo) return onClose()
          // Le formulaire reste ouvert : on ajoute souvent plusieurs choses de suite.
          setTexte('')
          setLien('')
        },
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-lg bg-gray-50 p-3">
      <input
        autoFocus
        required
        maxLength={300}
        pattern=".*\S.*"
        value={texte}
        onChange={(event) => setTexte(event.target.value)}
        aria-label="À faire ou à acheter"
        placeholder="À faire ou à acheter"
        className="form-field w-full"
      />
      <input
        required
        maxLength={60}
        pattern=".*\S.*"
        list={listId}
        value={piece}
        onChange={(event) => setPiece(event.target.value)}
        aria-label="Pièce"
        placeholder="Pièce"
        className="form-field w-full"
      />
      <datalist id={listId}>
        {rooms.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <input
        inputMode="url"
        maxLength={1990}
        value={lien}
        onChange={(event) => setLien(event.target.value)}
        aria-label="Lien"
        placeholder="Lien (facultatif)"
        className="form-field w-full"
      />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {todo && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Supprimer « ${todo.texte} » ?`) && remove.mutate(todo.id, { onSuccess: onClose })}
            className="mr-auto min-h-8 text-sm font-medium text-red-600 underline disabled:opacity-60"
          >
            Supprimer
          </button>
        )}
        <button type="button" onClick={onClose} className="px-2 py-2 text-sm text-gray-600 hover:text-gray-900">
          {todo ? 'Annuler' : 'Fermer'}
        </button>
        <button type="submit" disabled={save.isPending} className="btn-primary px-3 py-2">
          {todo ? 'Enregistrer' : 'Ajouter'}
        </button>
      </div>
    </form>
  )
}
