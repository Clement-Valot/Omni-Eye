// frontend/src/components/domain/nutrition/GtkMore.tsx
//
// « Pour aller plus loin » : qualité des protéines, index glycémique, acides gras.
import { DIAAS, DIAAS_NOTE, FATTY_ACIDS, GLYCEMIC_INDEX } from './gtkContent'

const DIAAS_MAX = 120
const STEP = 18

// Chaîne de carbones en zigzag ; une double liaison est doublée d'un second trait.
function Chain({ doubles }: { doubles: number[] }) {
  const points = Array.from({ length: 10 }, (_, index) => ({ x: 8 + index * STEP, y: index % 2 ? 10 : 26 }))
  return (
    <svg viewBox="0 0 178 38" preserveAspectRatio="xMinYMid meet" className="h-10 w-full max-w-56 text-gray-700" aria-hidden="true">
      <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {doubles.map((rank) => {
        const [from, to] = [points[rank], points[rank + 1]]
        return (
          <line key={rank} x1={from.x + 3} y1={from.y + 7} x2={to.x + 3} y2={to.y + 7} className="stroke-emerald-600" strokeWidth="3" strokeLinecap="round" />
        )
      })}
    </svg>
  )
}

export function GtkMore() {
  return (
    <div className="grid gap-6 pt-3 lg:grid-cols-2 lg:gap-x-8">
      <div className="lg:row-span-2">
        <h3 className="text-sm font-semibold text-gray-900">Qualité des protéines (DIAAS)</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {DIAAS.map(({ food, score }) => (
            <li key={food} className="flex items-center gap-2">
              <span className="w-28 shrink-0 text-gray-700">{food}</span>
              <span className="h-3 min-w-0 flex-1 rounded-full bg-gray-100" aria-hidden="true">
                <span className="block h-full rounded-full bg-emerald-600" style={{ width: `${(score / DIAAS_MAX) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right font-semibold tabular-nums text-gray-900">{score}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-gray-600">{DIAAS_NOTE}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-gray-900">Index glycémique</h3>
        <svg viewBox="0 0 240 98" className="mt-3 w-full max-w-sm text-gray-600" aria-hidden="true">
          <path d="M10 6V78H234" fill="none" className="stroke-gray-300" strokeWidth="1.5" />
          <path d="M10 70C40 70 44 12 70 12S108 66 150 70 210 70 230 70" fill="none" className="stroke-amber-600" strokeWidth="3" strokeLinecap="round" />
          <path d="M10 70C50 70 70 42 112 42S180 62 230 66" fill="none" className="stroke-emerald-600" strokeWidth="3" strokeLinecap="round" />
          <g className="fill-current" fontSize="11">
            <text x="104" y="16">Rapide</text>
            <text x="150" y="42">Lent</text>
            <text x="14" y="92">Sucre dans le sang, au fil du temps</text>
          </g>
        </svg>
        <p className="mt-2 text-sm text-gray-700">{GLYCEMIC_INDEX}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-gray-900">Acides gras</h3>
        <ul className="mt-2 space-y-2">
          {FATTY_ACIDS.map(({ name, doubles, text }) => (
            <li key={name} className="text-sm text-gray-700">
              <Chain doubles={doubles} />
              <strong className="font-semibold text-gray-900">{name}.</strong> {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
