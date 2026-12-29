// frontend/src/components/domain/nutrition/NeedsPanel.tsx
//
// Apports moyens d'une journée du menu, face aux besoins du corps.
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import type { Intake, Meal, Nutrition, Recipe } from '@/types/nutrition'
import { formatNumber } from '@/utils/format'
import { averageIntake, MACROS, MICROS } from '@/utils/nutrition'
import { ProfileForm } from './ProfileForm'

const GOALS = { seche: 'perdre du gras', maintien: 'rester stable', masse: 'prendre du muscle' }

function Meter({ label, unit, value, target }: { label: string; unit: string; value: number; target: number }) {
  const share = target > 0 ? value / target : 0
  const amount = (number: number): string => formatNumber(number < 10 ? number : Math.round(number))
  return (
    <li className="text-sm">
      <div className="flex justify-between gap-2">
        <span className="text-gray-700">{label}</span>
        <span className="tabular-nums text-gray-600">
          <strong className="font-semibold text-gray-900">{amount(value)}</strong> / {amount(target)} {unit}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(share * 100))} className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, share * 100)}%` }} />
        </div>
        <span className="w-10 text-right text-xs tabular-nums text-gray-600">{Math.round(share * 100)} %</span>
      </div>
    </li>
  )
}

export function NeedsPanel({ data, meals, recipes }: { data: Nutrition; meals: Meal[]; recipes: Map<string, Recipe> }) {
  const [editing, setEditing] = useState(false)
  const { besoins, profil } = data
  const { apports, jours, sansEstimation } = averageIntake(meals, recipes)
  const foods = new Map(data.aliments.map((food) => [food.id, food]))
  const incomplete = meals.some(({ recette }) =>
    recipes.get(recette ?? '')?.ingredients.some(({ aliment }) => MICROS.some(({ key }) => foods.get(aliment)?.micros[key] === undefined)),
  )
  const meters = (rows: { key: keyof Intake; label: string; unit: string }[], target: Intake) =>
    rows.map(({ key, label, unit }) => <Meter key={key} label={label} unit={key === 'kcal' ? '' : unit} value={apports[key]} target={target[key]} />)

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-gray-900">Apports et besoins par jour</h2>
          {besoins && (
            <p className="mt-1 text-sm text-gray-600">
              Pour {GOALS[profil.objectif]}, avec {formatNumber(besoins.depense)} kcal dépensées par jour{' '}
              {besoins.source === 'montre' ? 'selon ta montre' : "d'après ton profil"}.
            </p>
          )}
        </div>
        <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
          Mes besoins
        </button>
      </div>
      {!besoins && <p className="mt-3 text-sm text-gray-700">Renseigne ton poids, ta taille, ton année de naissance et ton sexe pour calculer tes besoins.</p>}
      {besoins && jours === 0 && <p className="mt-3 text-sm text-gray-700">Aucun repas estimé sur cette période.</p>}
      {besoins && jours > 0 && (
        <>
          <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-5 lg:gap-x-5">{meters(MACROS, besoins.besoins)}</ul>
          <details className="mt-4" open>
            <summary className="cursor-pointer text-sm font-medium text-gray-700">Vitamines et minéraux</summary>
            <ul className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">{meters(MICROS, besoins.besoins)}</ul>
          </details>
          <p className="mt-4 text-xs text-gray-500">
            Moyenne sur {jours} {jours > 1 ? 'jours' : 'jour'}, avec les seuls repas du menu : ce que tu manges en dehors s'y ajoute.
            {sansEstimation > 0 && ` ${sansEstimation} ${sansEstimation > 1 ? 'repas sans calories ne comptent pas' : 'repas sans calories ne compte pas'}.`}
            {incomplete && ' Vitamines et minéraux sous-estimés : ils manquent pour certains aliments.'}
          </p>
        </>
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Mes besoins">
        <ProfileForm profile={profil} onClose={() => setEditing(false)} />
      </Modal>
    </section>
  )
}
