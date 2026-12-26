// frontend/src/components/domain/TodoCard.tsx
//
// Travaux et achats, lus dans la page Notion de l'appartement. Ce qui est coché
// dans Notion disparaît d'ici.
import { Link } from 'react-router-dom'
import { useTodoList } from '@/hooks/useIntegrations'
import type { TodoItem } from '@/types'
import { countTodo, remainingTodo } from '@/utils/todo'

const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, '')

function Item({ item }: { item: TodoItem }) {
  return (
    <li className="text-sm text-gray-800">
      <span className="break-words">{item.texte}</span>
      {item.liens.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" className="ml-2 inline-block text-xs font-medium text-brand-700 underline">
          {hostOf(url)}
        </a>
      ))}
      {item.enfants.length > 0 && (
        <ul className="ml-1 mt-1.5 list-disc space-y-1.5 pl-4">
          {item.enfants.map((child) => (
            <Item key={child.id} item={child} />
          ))}
        </ul>
      )}
    </li>
  )
}

export function TodoCard() {
  const { data, isLoading, error } = useTodoList()
  const items = remainingTodo(data?.items ?? [])
  const groups = items.filter(({ enfants }) => enfants.length > 0)
  const single = items.filter(({ enfants }) => enfants.length === 0)

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Travaux et achats</h2>
          {items.length > 0 && <p className="mt-1 text-2xl font-bold text-gray-900">{countTodo(items)} à faire</p>}
        </div>
        {data && (
          <a
            href={data.url}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            Ouvrir dans Notion
          </a>
        )}
      </div>
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error.message}
        </p>
      )}
      {data === null && (
        <p className="mt-3 text-sm text-gray-600">
          Connecte ta page Notion pour voir ta liste ici.{' '}
          <Link to="/integrations" className="font-medium text-brand-700 underline">
            Ouvrir les connexions
          </Link>
        </p>
      )}
      {data && items.length === 0 && <p className="mt-3 text-sm text-gray-700">Rien à faire ni à acheter.</p>}
      {items.length > 0 && (
        <div className="mt-4 gap-8 sm:columns-2 lg:columns-3">
          {groups.map(({ id, texte, enfants }) => (
            <section key={id} className="mb-5 break-inside-avoid">
              <h3 className="text-sm font-semibold text-gray-900">{texte.replace(/\s*:$/, '')}</h3>
              <ul className="mt-2 space-y-1.5">
                {enfants.map((item) => (
                  <Item key={item.id} item={item} />
                ))}
              </ul>
            </section>
          ))}
          {single.length > 0 && (
            <ul className="mb-5 break-inside-avoid space-y-1.5">
              {single.map((item) => (
                <Item key={item.id} item={item} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
