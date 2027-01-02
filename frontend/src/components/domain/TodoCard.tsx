// frontend/src/components/domain/TodoCard.tsx
//
// Travaux et décoration, par pièce ; les achats sont dans Ameublement. Coché, un élément passe dans la liste repliée « Fait ».
import { useState } from 'react'
import { useSetTodoDone, useTodos } from '@/hooks/useTodos'
import type { Todo } from '@/types'
import { hostOf, roomsOf } from '@/utils/todos'
import { Comments } from './Comments'
import { TodoForm } from './TodoForm'

type OpenForm = { id: string } | { room: string } | null

export function TodoCard() {
  const { data, isLoading, isError } = useTodos()
  const setDone = useSetTodoDone()
  const [open, setOpen] = useState<OpenForm>(null)
  const close = () => setOpen(null)

  const remaining = data?.filter(({ fait }) => !fait) ?? []
  const done = (data?.filter(({ fait }) => fait) ?? []).sort((a, b) => (b.faitLe ?? '').localeCompare(a.faitLe ?? ''))
  const rooms = roomsOf(remaining)
  const roomNames = [...new Set((data ?? []).map(({ piece }) => piece))]
  const isAdding = (room: string): boolean => open !== null && 'room' in open && open.room === room

  const checkbox = ({ id, texte, fait }: Todo) => (
    <input
      type="checkbox"
      checked={setDone.isPending && setDone.variables.id === id ? !fait : fait}
      disabled={setDone.isPending}
      onChange={() => setDone.mutate({ id, fait: !fait })}
      aria-label={texte}
      className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
    />
  )

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Travaux & décoration</h2>
          {remaining.length > 0 && <p className="mt-1 text-2xl font-bold text-gray-900">{remaining.length} à faire</p>}
        </div>
        {data && (
          <button
            type="button"
            onClick={() => setOpen({ room: '' })}
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            Ajouter
          </button>
        )}
      </div>
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger la liste.</p>}
      {setDone.isError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          Enregistrement impossible. Réessaie.
        </p>
      )}
      {isAdding('') && (
        <div className="mt-4 sm:max-w-md">
          <TodoForm rooms={roomNames} onClose={close} />
        </div>
      )}
      {data && remaining.length === 0 && <p className="mt-3 text-sm text-gray-700">Rien à faire.</p>}
      {rooms.length > 0 && (
        <div className="mt-4 gap-8 sm:columns-2 xl:columns-3">
          {rooms.map(({ piece, todos }) => (
            <section key={piece} aria-label={piece} className="mb-5 break-inside-avoid">
              <h3 className="flex items-center justify-between gap-2 text-sm font-semibold text-gray-900">
                {piece}
                <button
                  type="button"
                  onClick={() => setOpen({ room: piece })}
                  aria-label={`Ajouter dans ${piece}`}
                  className="icon-btn text-lg font-normal text-brand-700"
                >
                  +
                </button>
              </h3>
              <ul className="space-y-1">
                {todos.map((todo) =>
                  open !== null && 'id' in open && open.id === todo.id ? (
                    <li key={todo.id}>
                      <TodoForm todo={todo} rooms={roomNames} onClose={close} />
                    </li>
                  ) : (
                    <li key={todo.id} className="flex items-start gap-3 py-1 text-sm">
                      {checkbox(todo)}
                      <span className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setOpen({ id: todo.id })}
                          title="Modifier"
                          className="break-words text-left text-gray-800 hover:underline"
                        >
                          {todo.texte}
                        </button>
                        {todo.lien && (
                          <a href={todo.lien} target="_blank" rel="noreferrer" className="ml-2 text-xs font-medium text-brand-700 underline">
                            {hostOf(todo.lien)}
                          </a>
                        )}
                      </span>
                      <span className="-my-2">
                        <Comments cible={`travaux|${todo.id}`} nom={todo.texte} />
                      </span>
                    </li>
                  ),
                )}
              </ul>
              {isAdding(piece) && (
                <div className="mt-2">
                  <TodoForm room={piece} rooms={roomNames} onClose={close} />
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      {done.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium text-gray-700">Fait ({done.length})</summary>
          <ul className="scrollbar-thin mt-2 max-h-64 overflow-y-auto">
            {done.map((todo) => (
              <li key={todo.id} className="flex items-start gap-3 py-1 text-gray-600">
                {checkbox(todo)}
                <span className="min-w-0 flex-1 break-words">
                  {todo.texte} <span className="text-xs text-gray-500">{todo.piece}</span>
                </span>
                <span className="-my-2">
                  <Comments cible={`travaux|${todo.id}`} nom={todo.texte} />
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
