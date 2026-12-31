// frontend/src/components/domain/nutrition/GtkSection.tsx
//
// Good To Know : l'essentiel de la nutrition en un coup d'œil, le détail en
// dépliant. Lecture seule ; seuls les besoins viennent des données.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Nutrition } from '@/types/nutrition'
import { formatNumber } from '@/utils/format'
import { macroShares } from '@/utils/nutrition'
import {
  CARBS_LEGEND, CARBS_SCALE, COMPLETE_PAIRS, DISCLAIMER, ENERGY_MACROS, ENERGY_PER_GRAM, ESSENTIALS, FATS, FIBERS,
  FIBERS_WARNING, MEAL_IDEAS, RESTING_SHARE, SOURCES, VITAMINS, VITAMINS_WARNING, WEEK, WEEK_NOTE, type Side,
} from './gtkContent'
import { GtkMore } from './GtkMore'

const CARD = 'rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100'
const SUMMARY = 'cursor-pointer rounded-lg py-3 text-sm font-medium text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'
const LINK = 'font-medium text-brand-700 underline'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={CARD}>
      <h2 className="font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  )
}

function Icon({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/30 text-xl">
      {children}
    </span>
  )
}

const Warning = ({ children }: { children: string }) => (
  <p className="mt-3 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
    <span aria-hidden="true">⚠️</span>
    {children}
  </p>
)

function DayEnergy({ besoins }: { besoins: Nutrition['besoins'] }) {
  if (!besoins) {
    return (
      <p className="mt-2 text-sm text-gray-700">
        Tes besoins ne sont pas encore calculés : remplis « Mes besoins » dans{' '}
        <Link to="?onglet=menu" className={LINK}>
          l'onglet Menu
        </Link>
        .
      </p>
    )
  }
  const shares = macroShares(besoins.besoins)
  return (
    <>
      <p className="mt-1 text-sm text-gray-700">
        <strong className="text-2xl font-bold tabular-nums text-gray-900">{formatNumber(besoins.besoins.kcal)}</strong> kcal par jour
      </p>
      <div className="mt-3 flex h-7 gap-0.5 overflow-hidden rounded-lg" aria-hidden="true">
        {ENERGY_MACROS.map(({ key, color }) => shares[key] > 0 && <div key={key} style={{ width: `${shares[key]}%`, backgroundColor: color }} />)}
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {ENERGY_MACROS.map(({ key, label, color }) => (
          <li key={key} className="text-sm text-gray-700">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
            <strong className="block text-lg font-semibold tabular-nums text-gray-900">{shares[key]} %</strong>
            <span className="tabular-nums">{formatNumber(besoins.besoins[key])} g</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function Comparison({ sides }: { sides: Side[] }) {
  return (
    <ul className="mt-2 grid gap-3 sm:grid-cols-2">
      {sides.map(({ icon, title, effect, foods }) => (
        <li key={title} className="flex gap-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
          <Icon>{icon}</Icon>
          <div className="min-w-0">
            <h4 className="font-semibold text-gray-900">{title}</h4>
            <p>{effect}</p>
            <p className="mt-1 text-gray-600">{foods}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

function FatList({ title, icon, foods }: { title: string; icon: string; foods: string[] }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3">
      <h4 className="text-sm font-semibold text-gray-900">
        <span aria-hidden="true">{icon} </span>
        {title}
      </h4>
      <ul className="mt-2 space-y-1.5 text-sm text-gray-700">
        {foods.map((food) => (
          <li key={food}>{food}</li>
        ))}
      </ul>
    </div>
  )
}

export function GtkSection({ data }: { data: Nutrition }) {
  const fibres = data.besoins?.besoins.fibres
  return (
    <div className="series-colors space-y-4">
      <Card title="L'essentiel">
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ESSENTIALS.map(({ icon, text }) => (
            <li key={icon} className="flex items-center gap-3 text-sm text-gray-800">
              <Icon>{icon}</Icon>
              {text}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Ta journée en calories">
        <DayEnergy besoins={data.besoins} />
        <ul className="mt-4 flex flex-wrap gap-2 text-xs text-gray-700">
          {ENERGY_PER_GRAM.map(({ label, kcal }) => (
            <li key={label} className="rounded-full bg-gray-100 px-2.5 py-1">
              1 g {label === 'alcool' ? "d'" : 'de '}
              {label} = {kcal} kcal
            </li>
          ))}
        </ul>
        <details className="mt-1">
          <summary className={SUMMARY}>D'où vient cette dépense ?</summary>
          <p className="text-sm text-gray-700">{RESTING_SHARE}</p>
        </details>
      </Card>

      <Card title="Les 3 macros">
        <ul className="mt-3 grid gap-3 lg:grid-cols-3">
          {ENERGY_MACROS.map(({ key, label, icon, color, role, sources, detail }) => (
            <li key={key} className="rounded-lg border-t-4 bg-gray-50 px-3 pt-3 text-sm text-gray-700" style={{ borderColor: color }}>
              <h3 className="font-semibold text-gray-900">
                <span aria-hidden="true">{icon} </span>
                {label}
              </h3>
              <p className="mt-1">{role}</p>
              <p className="mt-1 text-gray-600">{sources}</p>
              <details>
                <summary className={SUMMARY}>
                  En savoir plus<span className="sr-only"> sur les {label.toLowerCase()}</span>
                </summary>
                <p className="pb-3">{detail}</p>
              </details>
            </li>
          ))}
        </ul>
        <div className="mt-3 rounded-lg bg-accent/20 p-3 text-center text-sm text-gray-800">
          <p className="font-semibold text-gray-900">
            <span aria-hidden="true">🌾 </span>céréale + <span aria-hidden="true">🫘 </span>légumineuse = protéines complètes
          </p>
          <p className="mt-1">Exemples : {COMPLETE_PAIRS.join(', ')}.</p>
        </div>
      </Card>

      <Card title="Bien choisir">
        <h3 className="mt-3 text-sm font-semibold text-gray-900">Graisses</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <FatList title="À privilégier" icon="✅" foods={FATS.good} />
          <FatList title="À limiter" icon="🔻" foods={FATS.limit} />
        </div>
        <h3 className="mt-5 text-sm font-semibold text-gray-900">Glucides, du plus lent au plus rapide</h3>
        <ol className="relative mt-3 space-y-3 before:absolute before:bottom-5 before:left-5 before:top-5 before:w-0.5 before:bg-accent sm:grid sm:grid-cols-5 sm:gap-2 sm:space-y-0 sm:before:bottom-auto sm:before:left-[10%] sm:before:right-[10%] sm:before:h-0.5 sm:before:w-auto">
          {CARBS_SCALE.map(({ icon, label }, index) => (
            <li key={label} className="relative flex items-center gap-3 text-sm text-gray-800 sm:flex-col sm:gap-1.5 sm:text-center">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-xl ring-2 ring-accent">
                {icon}
              </span>
              <span>
                {label}
                {index === 0 && <span className="text-xs text-gray-600 sm:block"> (lent)</span>}
                {index === CARBS_SCALE.length - 1 && <span className="text-xs text-gray-600 sm:block"> (rapide)</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-gray-700">
          {CARBS_LEGEND} <span className="text-gray-600">Ordre indicatif.</span>
        </p>
      </Card>

      <Card title="Fibres et vitamines">
        <h3 className="mt-3 text-sm font-semibold text-gray-900">Fibres{fibres !== undefined && ` : objectif ${formatNumber(fibres)} g par jour`}</h3>
        <Comparison sides={FIBERS} />
        <Warning>{FIBERS_WARNING}</Warning>
        <h3 className="mt-5 text-sm font-semibold text-gray-900">Vitamines</h3>
        <Comparison sides={VITAMINS} />
        <Warning>{VITAMINS_WARNING}</Warning>
      </Card>

      <Card title="Ta semaine">
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {WEEK.map(({ icon, mark, period, food }) => (
            <li key={food} className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
              <span aria-hidden="true" className="text-xl">{icon}</span>
              <strong className="block text-lg font-bold leading-tight text-gray-900">{mark}</strong>
              {period && <span className="block text-xs text-gray-600">{period}</span>}
              <span className="mt-1 block">{food}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-gray-700">{WEEK_NOTE}</p>
      </Card>

      <Card title="Idées de repas">
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MEAL_IDEAS.map((idea) => (
            <li key={idea.join()} className="flex items-start justify-between gap-1 rounded-lg bg-gray-50 p-3 text-center text-sm text-gray-800">
              {idea.map(([icon, name], index) => (
                <span key={name} className="contents">
                  {index > 0 && <span className="pt-1 font-semibold text-gray-500">+</span>}
                  <span className="min-w-0 flex-1">
                    <span aria-hidden="true" className="block text-2xl">{icon}</span>
                    {name}
                  </span>
                </span>
              ))}
            </li>
          ))}
        </ul>
      </Card>

      <details className={CARD}>
        <summary className={`${SUMMARY} !text-base !font-semibold !text-gray-900`}>Pour aller plus loin</summary>
        <GtkMore />
      </details>

      <p className="text-xs text-gray-600">
        {DISCLAIMER} Sources :{' '}
        {SOURCES.map(({ label, url }, index) => (
          <span key={url}>
            {index > 0 && ', '}
            <a href={url} target="_blank" rel="noreferrer" className={LINK}>
              {label}
            </a>
          </span>
        ))}
        .
      </p>
    </div>
  )
}
