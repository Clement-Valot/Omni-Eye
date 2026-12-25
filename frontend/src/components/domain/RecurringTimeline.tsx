// frontend/src/components/domain/RecurringTimeline.tsx
//
// Contenu de la fenêtre « Récurrence » : le mois sur une frise. Sur téléphone,
// la même frise est verticale, l'horizontale y serait illisible.
import { useRecurring } from '@/hooks/useTransactions'
import type { RecurringExpense } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { LABEL_DAYS, MONTH_DAYS, timelineLanes } from '@/utils/timeline'

const LANE_HEIGHT = 60
const AXIS_DAYS = [1, 5, 10, 15, 20, 25, 31]
const left = (day: number): string => `${((day - 1) / MONTH_DAYS) * 100}%`
const dueDay = (jour: number): string => (jour === 1 ? '1er' : String(jour))

function status(expense: RecurringExpense, month: string): string {
  const isPaid = expense.prochaine.slice(0, 7) > month
  return isPaid ? 'Payé ce mois-ci' : `Prévu le ${formatDay(expense.prochaine, { day: 'numeric', month: 'long' })}`
}

function HorizontalTimeline({ expenses, today }: { expenses: RecurringExpense[]; today: string }) {
  const items = timelineLanes(expenses)
  const height = (Math.max(...items.map(({ lane }) => lane)) + 1) * LANE_HEIGHT
  const month = today.slice(0, 7)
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
          {items.map((item, index) => {
            const isPaid = item.prochaine.slice(0, 7) > month
            return (
              <li
                key={index}
                title={`${item.nom} : ${status(item, month).toLowerCase()}`}
                className={`absolute rounded-r-md border-l-4 px-2 py-1 text-xs ${
                  isPaid ? 'border-gray-300 bg-gray-100 text-gray-600' : 'border-brand-600 bg-brand-50 text-gray-900'
                }`}
                style={{ left: left(item.start), top: item.lane * LANE_HEIGHT + 4, width: `calc(${(LABEL_DAYS / MONTH_DAYS) * 100}% - 6px)` }}
              >
                <p className="truncate font-medium">{item.nom}</p>
                <p className="truncate tabular-nums">
                  le {dueDay(item.jour)} · {formatCurrency(item.montant, item.devise)}
                </p>
                <span className="sr-only">{status(item, month)}</span>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-1 bg-gray-300" /> Payé ce mois-ci
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-1 bg-brand-600" /> À venir
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-3 border-l-2 border-dashed border-red-500" /> Aujourd'hui
        </span>
      </p>
    </div>
  )
}

function VerticalTimeline({ expenses, today }: { expenses: RecurringExpense[]; today: string }) {
  const month = today.slice(0, 7)
  const days = [...new Set(expenses.map(({ jour }) => jour))]
  return (
    <ol className="ml-2 border-l-2 border-gray-200 md:hidden">
      {days.map((day) => {
        const due = expenses.filter(({ jour }) => jour === day)
        const isPaid = due.every(({ prochaine }) => prochaine.slice(0, 7) > month)
        return (
          <li key={day} className="relative pb-5 pl-5">
            <span
              aria-hidden
              className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-2 ring-surface ${isPaid ? 'bg-gray-300' : 'bg-brand-600'}`}
            />
            <p className="text-sm font-semibold text-gray-900">Le {dueDay(day)}</p>
            <ul className="mt-1 space-y-1.5 text-sm">
              {due.map((expense, index) => (
                <li key={index} className="flex justify-between gap-3">
                  <span className="min-w-0 break-words text-gray-800">
                    {expense.nom}
                    <span className="block text-xs text-gray-500">{status(expense, month)}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-gray-900">{formatCurrency(expense.montant, expense.devise)}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

export function RecurringTimeline() {
  const { data, isLoading, isError } = useRecurring()
  if (isLoading) return <div className="h-72 animate-pulse rounded-lg bg-gray-100" />
  if (isError || !data) return <p className="text-sm text-red-600">Impossible de charger les dépenses récurrentes.</p>
  if (data.length === 0) {
    return <p className="text-sm text-gray-600">Aucune dépense mensuelle repérée. Il faut deux mois d'opérations au moins.</p>
  }

  const today = localIsoDate()
  // Pas de conversion de change : le total suit la devise la plus courante de la liste.
  const devise = data.some((expense) => expense.devise === 'EUR') ? 'EUR' : data[0].devise
  const counted = data.filter((expense) => expense.devise === devise)
  const sum = (expenses: RecurringExpense[]): number => expenses.reduce((total, { montant }) => total + montant, 0)
  const remaining = sum(counted.filter(({ prochaine }) => prochaine.slice(0, 7) <= today.slice(0, 7)))

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-bold text-gray-900">{formatCurrency(sum(counted), devise)}</span>
        <span className="text-sm text-gray-600">
          par mois, dont {formatCurrency(remaining, devise)} encore à payer en {formatDay(today, { month: 'long' })}
        </span>
      </p>
      <div className="mt-5">
        <HorizontalTimeline expenses={data} today={today} />
        <VerticalTimeline expenses={data} today={today} />
      </div>
      <p className="mt-4 text-xs text-gray-500">
        Repérées dans tes opérations : même libellé, montant proche, une fois par mois. Un week-end peut retarder le prélèvement.
      </p>
    </div>
  )
}
