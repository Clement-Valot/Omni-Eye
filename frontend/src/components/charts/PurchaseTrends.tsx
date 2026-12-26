// frontend/src/components/charts/PurchaseTrends.tsx
//
// Montant dépensé pour l'appartement au fil du temps (courbe) et achats de
// chaque jour (colonnes). Un clic sur un jour ouvre ses achats.
import { useMemo, useState, type ReactNode } from 'react'
import type { TooltipProps } from 'recharts'
import type { Furnishing } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { nearestPurchaseDay, purchaseCount, purchaseDays, totalPaid, undatedPurchases, type PurchaseDay } from '@/utils/furnishings'
import { trendWindow, type TrendRange } from '@/utils/trendRange'
import { CurveAndDayBars } from './CurveAndDayBars'
import { RangeSelector } from './RangeSelector'

const RANGES: TrendRange[] = ['12w', '12m', 'all']
const UNDATED = 'sans date'

const formatEuros = (value: number): string => formatCurrency(value, 'EUR')
const longDay = (day: string): string => formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })

function PurchaseTooltip({ active, payload, days }: TooltipProps<number, string> & { days: PurchaseDay[] }) {
  const hovered = payload?.[0]?.payload as PurchaseDay | undefined
  const point = hovered && nearestPurchaseDay(days, hovered.period)
  if (!active || !point) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{longDay(point.period)}</p>
      <p className="mt-1 flex items-center gap-2">
        <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" />
        <span className="text-sm font-semibold text-gray-900">{formatEuros(point.cumulative)}</span>
        <span className="text-gray-500">au total</span>
      </p>
      <p className="mt-0.5 flex items-center gap-2">
        <span aria-hidden className="spending-key h-3 w-3 rounded-sm" />
        <span className="text-sm font-semibold text-gray-900">{formatEuros(point.spending)}</span>
        <span className="text-gray-500">{point.purchases === 0 ? 'aucun achat' : `pour ${purchaseCount(point.purchases)}`}</span>
      </p>
    </div>
  )
}

// Occupe deux tiers d'une grille de trois colonnes, à la hauteur de sa voisine ;
// le détail d'un jour s'ouvre dessous, sur toute la largeur.
interface PurchaseTrendsProps {
  items: Furnishing[]
  renderItems: (items: Furnishing[]) => ReactNode
}

export function PurchaseTrends({ items, renderItems }: PurchaseTrendsProps) {
  const [range, setRange] = useState<TrendRange>('12m')
  const [selected, setSelected] = useState<string | null>(null)
  const today = localIsoDate()
  const data = useMemo(() => purchaseDays(items, trendWindow(range).from, today), [items, range, today])
  const undated = undatedPurchases(items)
  const shown = selected === UNDATED ? undated : items.filter(({ date }) => selected !== null && date === selected)

  return (
    <>
      <div className="purchase-chart flex min-w-0 flex-col lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 lg:min-h-10">
          <h4 className="text-sm font-medium text-gray-700">Montant dépensé au cours du temps</h4>
          <RangeSelector value={range} onChange={setRange} ranges={RANGES} />
        </div>
        {data.length === 0 ? (
          <p className="mt-4 text-sm text-gray-600">Aucun achat daté pour l'instant.</p>
        ) : (
          <div className="mt-4 flex flex-1 flex-col">
            <div className="mb-1 flex justify-between gap-3 text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" />
                Total dépensé (€)
              </span>
              <span className="flex items-center gap-1.5">
                Achats du jour (€)
                <span aria-hidden className="spending-key h-3 w-3 rounded-sm" />
              </span>
            </div>
            <div className="relative h-64 lg:h-auto lg:flex-1" role="img" aria-label="Montant dépensé au cours du temps : le détail de chaque achat est dans la liste par catégorie">
              <CurveAndDayBars
                data={data}
                curveKey="curve"
                barKey="spending"
                selected={selected === UNDATED ? null : selected}
                onSelect={(day) => setSelected(nearestPurchaseDay(data, day)?.period ?? day)}
                className="absolute inset-0"
                tooltip={<PurchaseTooltip days={data} />}
              />
            </div>
          </div>
        )}
        {undated.length > 0 && (
          <button
            type="button"
            aria-expanded={selected === UNDATED}
            onClick={() => setSelected(selected === UNDATED ? null : UNDATED)}
            className="mt-3 min-h-11 self-start text-left text-xs text-gray-600 underline decoration-gray-300 underline-offset-2 hover:text-gray-900"
          >
            {purchaseCount(undated.length)} sans date ({formatEuros(totalPaid(undated))}), comptés dès le début de la courbe
          </button>
        )}
      </div>
      {selected !== null && (selected !== UNDATED || shown.length > 0) && (
        <section aria-label={selected === UNDATED ? 'Achats sans date' : `Achats du ${longDay(selected)}`} className="border-t border-gray-200 pt-3 lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h5 className="text-sm font-medium text-gray-700">{selected === UNDATED ? 'Achats sans date' : `Achats du ${longDay(selected)}`}</h5>
              <p className="text-xs text-gray-500">
                {shown.length > 0 ? `${formatEuros(totalPaid(shown))}, ${purchaseCount(shown.length)}` : 'Aucun achat ce jour-là.'}
              </p>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Fermer le détail" className="icon-btn shrink-0">
              ✕
            </button>
          </div>
          <div className="scrollbar-thin max-h-80 overflow-y-auto pr-2">{renderItems(shown)}</div>
        </section>
      )}
    </>
  )
}
