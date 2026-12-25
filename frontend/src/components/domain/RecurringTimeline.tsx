// frontend/src/components/domain/RecurringTimeline.tsx
//
// Contenu de la fenêtre « Récurrence » : le mois sur une frise. Sur téléphone,
// la même frise est verticale, l'horizontale y serait illisible.
import { SliceKey, sliceBackground } from '@/components/charts/CategoryPie'
import { useCategories, useRecurring } from '@/hooks/useTransactions'
import type { RecurringCalendar } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { LABEL_DAYS, MONTH_DAYS, timelineLanes } from '@/utils/timeline'

interface Item {
  nom: string
  montant: number
  devise: string
  jour: number
  prochaine: string
  slot: number | null // couleur de la catégorie, null : à classer
  isPay: boolean
  isDone: boolean // déjà payé ou reçu ce mois-ci
}

const LANE_HEIGHT = 60
const AXIS_DAYS = [1, 5, 10, 15, 20, 25, 31]
const left = (day: number): string => `${((day - 1) / MONTH_DAYS) * 100}%`
const dueDay = (jour: number): string => (jour === 1 ? '1er' : String(jour))

function toItems({ depenses, paye }: RecurringCalendar, categories: string[], today: string): Item[] {
  const isDone = (prochaine: string): boolean => prochaine.slice(0, 7) > today.slice(0, 7)
  const items: Item[] = depenses.map(({ categorie, ...expense }) => ({
    ...expense,
    slot: categorie === null || !categories.includes(categorie) ? null : categories.indexOf(categorie),
    isPay: false,
    isDone: isDone(expense.prochaine),
  }))
  if (paye) items.push({ ...paye, slot: null, isPay: true, isDone: isDone(paye.prochaine) })
  return items.sort((a, b) => a.jour - b.jour)
}

function status({ isDone, isPay, prochaine }: Item): string {
  if (isDone) return isPay ? 'Reçue ce mois-ci' : 'Payé ce mois-ci'
  return `${isPay ? 'Prévue' : 'Prévu'} vers le ${formatDay(prochaine, { day: 'numeric', month: 'long' })}`
}

const title = ({ isPay, nom }: Item): string => (isPay ? `Paye · ${nom}` : nom)

function labelClass({ isDone, isPay }: Item): string {
  if (isPay) return isDone ? 'bg-gray-100 text-gray-600 ring-1 ring-brand-600' : 'bg-brand-600 text-white'
  return isDone ? 'bg-gray-100 text-gray-600' : 'text-gray-900'
}

function HorizontalTimeline({ items, today }: { items: Item[]; today: string }) {
  const placed = timelineLanes(items)
  const height = (Math.max(...placed.map(({ lane }) => lane)) + 1) * LANE_HEIGHT
  return (
    <div className="hidden md:block">
      <div aria-hidden className="relative h-6 border-b border-gray-300 text-xs text-gray-500">
        {AXIS_DAYS.map((day) => (
          <span key={day} className="absolute" style={{ left: left(day) }}>
            {day}
          </span>
        ))}
      </div>
      <div className="relative mt-1" style={{ height }}>
        {AXIS_DAYS.map((day) => (
          <div key={day} aria-hidden className="absolute inset-y-0 border-l border-gray-100" style={{ left: left(day) }} />
        ))}
        <div aria-hidden className="absolute inset-y-0 border-l-2 border-dashed border-red-500" style={{ left: left(Number(today.slice(8))) }} />
        <ul>
          {placed.map((item, index) => {
            const color = sliceBackground(item.slot)
            const isTinted = !item.isPay && !item.isDone && item.slot !== null
            return (
              <li
                key={index}
                title={`${title(item)} : ${status(item).toLowerCase()}`}
                className={`absolute overflow-hidden rounded-md py-1 pl-3 pr-2 text-xs ${labelClass(item)}`}
                style={{
                  left: left(item.start),
                  top: item.lane * LANE_HEIGHT + 4,
                  width: `calc(${(LABEL_DAYS / MONTH_DAYS) * 100}% - 6px)`,
                  background: isTinted ? `color-mix(in srgb, var(--pie-${(item.slot! % 8) + 1}) 22%, rgb(var(--c-surface)))` : undefined,
                }}
              >
                {!item.isPay && <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />}
                {!item.isPay && !item.isDone && item.slot === null && (
                  <span aria-hidden className="absolute inset-0 rounded-md ring-1 ring-inset ring-gray-300" />
                )}
                <p className="truncate font-medium">{title(item)}</p>
                <p className="truncate tabular-nums">
                  le {dueDay(item.jour)} · {formatCurrency(item.montant, item.devise)}
                </p>
                <span className="sr-only">{status(item)}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function VerticalTimeline({ items }: { items: Item[] }) {
  const days = [...new Set(items.map(({ jour }) => jour))]
  return (
    <ol className="ml-2 border-l-2 border-gray-200 md:hidden">
      {days.map((day) => {
        const due = items.filter(({ jour }) => jour === day)
        const isDone = due.every((item) => item.isDone)
        return (
          <li key={day} className="relative pb-5 pl-5">
            <span
              aria-hidden
              className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-2 ring-surface ${isDone ? 'bg-gray-300' : 'bg-brand-600'}`}
            />
            <p className={`text-sm font-semibold ${isDone ? 'text-gray-500' : 'text-gray-900'}`}>Le {dueDay(day)}</p>
            <ul className="mt-1 space-y-1.5 text-sm">
              {due.map((item, index) => (
                <li
                  key={index}
                  className={`flex justify-between gap-3 ${item.isPay ? `rounded-md px-2 py-1 ${labelClass(item)}` : item.isDone ? 'text-gray-500' : 'text-gray-900'}`}
                >
                  <span className="flex min-w-0 gap-2">
                    {!item.isPay && (
                      <span className="mt-1">
                        <SliceKey slot={item.slot} />
                      </span>
                    )}
                    <span className="min-w-0 break-words">
                      {title(item)}
                      <span className="block text-xs opacity-80">{status(item)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatCurrency(item.montant, item.devise)}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

function Legend({ items, categories }: { items: Item[]; categories: string[] }) {
  const slots = [...new Set(items.flatMap(({ isPay, slot }) => (isPay ? [] : [slot])))].sort((a, b) => (a ?? 99) - (b ?? 99))
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
      {slots.map((slot) => (
        <li key={slot} className="flex items-center gap-1.5">
          <SliceKey slot={slot} /> {slot === null ? 'À classer' : categories[slot]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-3 rounded-sm bg-gray-100 ring-1 ring-gray-300" /> Fond gris : déjà payé
      </li>
      <li className="hidden items-center gap-1.5 md:flex">
        <span aria-hidden className="h-3 border-l-2 border-dashed border-red-500" /> Aujourd'hui
      </li>
    </ul>
  )
}

export function RecurringTimeline() {
  const recurring = useRecurring()
  const categories = useCategories()
  if (recurring.isLoading || categories.isLoading) return <div className="h-72 animate-pulse rounded-lg bg-gray-100" />
  if (!recurring.data || !categories.data) {
    return <p className="text-sm text-red-600">Impossible de charger les dépenses récurrentes.</p>
  }

  const today = localIsoDate()
  const items = toItems(recurring.data, categories.data, today)
  if (items.length === 0) {
    return <p className="text-sm text-gray-600">Aucune dépense mensuelle repérée. Il faut deux mois d'opérations au moins.</p>
  }

  // Pas de conversion de change : le total suit l'euro, sinon la première devise de la liste.
  const devise = items.some((item) => item.devise === 'EUR') ? 'EUR' : items[0].devise
  const expenses = items.filter((item) => !item.isPay && item.devise === devise)
  const sum = (list: Item[]): number => list.reduce((total, { montant }) => total + montant, 0)

  return (
    <div className="pie-colors">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-bold text-gray-900">{formatCurrency(sum(expenses), devise)}</span>
        <span className="text-sm text-gray-600">
          par mois, dont {formatCurrency(sum(expenses.filter(({ isDone }) => !isDone)), devise)} encore à payer en{' '}
          {formatDay(today, { month: 'long' })}
        </span>
      </p>
      <div className="mt-5">
        <HorizontalTimeline items={items} today={today} />
        <VerticalTimeline items={items} />
        <Legend items={items} categories={categories.data} />
      </div>
      <p className="mt-4 text-xs text-gray-500">
        Repérées dans tes opérations : même libellé, montant proche, une fois par mois. Un week-end peut décaler la date. La paye
        affiche le dernier montant reçu.
      </p>
    </div>
  )
}
