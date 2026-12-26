// frontend/src/components/domain/PortfolioCard.tsx
//
// Encadré « Bourse » : actions détenues, cours, plus-value et valeur sur trois ans.
import { useState } from 'react'
import { formatRate, PortfolioChart } from '@/components/charts/PortfolioChart'
import { Modal } from '@/components/ui/Modal'
import { usePortfolio } from '@/hooks/usePortfolio'
import type { Portfolio, PortfolioLine, PortfolioPoint, PortfolioReturns, SellThreshold } from '@/types'
import { formatDay } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { byPlacement, gainOf, isReached, totalGain, yearMarks, type Gain } from '@/utils/portfolio'
import { PortfolioEditor } from './PortfolioEditor'

const shares = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 4 })
const signedPercent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const signedEuros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' })
const quoteTime = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

const rate = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

const euros = (value: number): string => formatCurrency(value, 'EUR')

function GainText({ gain }: { gain: Gain }) {
  return (
    <span className={`tabular-nums ${gain.ecart < 0 ? 'text-red-600' : 'text-green-700 dark:text-green-400'}`}>
      {signedEuros.format(gain.ecart)} ({signedPercent.format(gain.pct / 100)})
    </span>
  )
}

function Threshold({ threshold, line }: { threshold: SellThreshold; line: PortfolioLine }) {
  const { sens, prix, justification, sources, publieLe } = threshold
  const reached = isReached(threshold, line.cours)
  const gain = gainOf(line.nombre * line.prixAchat, line.nombre * prix)
  return (
    <details>
      <summary className={`cursor-pointer ${reached ? 'font-semibold text-red-600' : ''}`}>
        {reached && 'Seuil atteint. '}
        Seuil de vente : {sens === 'baisse' ? 'sous' : 'à partir de'} {euros(prix)}, soit <GainText gain={gain} />
      </summary>
      <div className="mt-1.5 space-y-1.5 pl-4">
        <p className="whitespace-pre-line break-words text-gray-700">{justification}</p>
        <p>
          Seuil de Gauthiériche du {formatDay(publieLe, { day: 'numeric', month: 'long', year: 'numeric' })}. Sources :{' '}
          {sources.map(({ titre, url }, index) => (
            <span key={url}>
              {index > 0 && ', '}
              <a href={url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline">
                {titre}
              </a>
            </span>
          ))}
        </p>
      </div>
    </details>
  )
}

// Ce que la courbe ne peut pas montrer : moyenne, années antérieures et limites du calcul.
function Returns({ returns, history }: { returns: PortfolioReturns; history: PortfolioPoint[] }) {
  const { annees, moyen, sansDate } = returns
  if (annees.length === 0) return null
  const shown = new Set(yearMarks(history, annees).map(({ annee }) => annee))
  const others = annees.filter(({ annee }) => !shown.has(annee))
  return (
    <div className="mt-2 text-xs text-gray-500">
      {moyen !== null && <p className="text-sm font-semibold text-gray-900">{formatRate(moyen)} par an depuis tes achats</p>}
      {others.length > 0 && <p>Avant la courbe : {others.map(({ annee, taux }) => `${annee} : ${formatRate(taux)}`).join(', ')}.</p>}
      <p>
        Traits verticaux : taux de rendement interne de chaque année, dividendes bruts compris, hors frais et impôts.
        {sansDate > 0 &&
          ` ${sansDate} ligne${sansDate > 1 ? 's' : ''} sans date d'achat, supposée${sansDate > 1 ? 's' : ''} détenue${sansDate > 1 ? 's' : ''} depuis trois ans : ajoute les dates dans « Modifier mes actions » pour obtenir ton rendement réel.`}
      </p>
    </div>
  )
}

function Line({ line }: { line: PortfolioLine }) {
  const { valeur, nombre, prixAchat, cours, dividende, seuil } = line
  const gain = cours === null ? null : gainOf(nombre * prixAchat, nombre * cours)
  return (
    <li className="grid grid-cols-2 gap-x-3 gap-y-0.5 py-2.5 text-sm md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.5fr)] md:items-center">
      <span className="min-w-0 break-words font-medium text-gray-900">
        {valeur}
        <span className="block text-xs font-normal text-gray-500">
          {shares.format(nombre)} action{nombre >= 2 && 's'}
        </span>
      </span>
      <span className="text-right font-semibold tabular-nums text-gray-900 md:order-4">{gain ? euros(gain.valeur) : '—'}</span>
      <span className="tabular-nums text-gray-600 md:order-2 md:text-right">
        <span className="md:hidden">Achat </span>
        {euros(prixAchat)}
      </span>
      <span className="text-right tabular-nums text-gray-600 md:order-3">
        <span className="md:hidden">Cours </span>
        {cours === null ? '—' : euros(cours)}
      </span>
      <span className="col-span-2 text-right md:order-5 md:col-span-1">{gain ? <GainText gain={gain} /> : 'Cours non reçu'}</span>
      {cours !== null && (
        <div className="col-span-full mt-1 space-y-1 text-xs text-gray-600 md:order-6">
          <p>
            {dividende
              ? `Dividende ${dividende.frequence} : ${euros(dividende.parAction)} par action et par an, soit ${rate.format(dividende.rendement)} % du cours`
              : 'Aucun dividende connu'}
          </p>
          {seuil && <Threshold threshold={seuil} line={line} />}
        </div>
      )}
    </li>
  )
}

function Lines({ lines }: { lines: PortfolioLine[] }) {
  return (
    <div className="mt-3 space-y-5">
      {byPlacement(lines).map(([placement, group]) => (
        <section key={placement}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-gray-200 pb-1.5 text-sm">
            <h3 className="font-semibold text-gray-900">{placement}</h3>
            <GainText gain={totalGain(group)} />
          </div>
          <div
            aria-hidden
            className="hidden grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.5fr)] gap-x-3 pt-2 text-right text-xs text-gray-500 md:grid"
          >
            <span className="text-left">Valeur</span>
            <span>Prix d'achat</span>
            <span>Cours</span>
            <span>Valeur actuelle</span>
            <span>Plus-value</span>
          </div>
          <ul className="divide-y divide-gray-100">
            {group.map((line, index) => (
              <Line key={index} line={line} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function PortfolioContent({ portfolio }: { portfolio: Portfolio }) {
  const { lignes, historique, rendement, erreur } = portfolio
  const priced = lignes.filter(({ cours }) => cours !== null)
  const reached = lignes.filter(({ seuil, cours }) => seuil && isReached(seuil, cours)).map(({ valeur }) => valeur)
  const missing = lignes.filter(({ cours }) => cours === null).map(({ valeur }) => valeur)
  const total = totalGain(lignes)
  const times = priced.flatMap(({ heure }) => heure ?? []).sort()
  const latest = times[times.length - 1]

  return (
    <>
      {priced.length > 0 && (
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="text-2xl font-bold text-gray-900">{euros(total.valeur)}</span>
          <span className="text-base font-semibold">
            <GainText gain={total} />
          </span>
          <span className="text-xs text-gray-500">pour {euros(total.achat)} investis</span>
        </p>
      )}
      {latest && <p className="mt-1 text-xs text-gray-500">Dernière cotation : {quoteTime.format(new Date(latest))}</p>}
      {(missing.length > 0 || erreur) && (
        <p className="mt-2 text-sm text-red-600">
          {missing.length > 0
            ? `Sans cours, hors du total : ${missing.join(', ')}. Vérifie le symbole dans « Modifier mes actions ».`
            : "Les cours n'ont pas pu être tous rafraîchis : les derniers connus sont affichés."}
          {erreur && ` ${erreur}.`}
        </p>
      )}
      {historique.length > 1 && (
        <div className="mt-4">
          <div className="mb-1 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" /> Valeur de tes actions
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="w-4 border-t-2 border-dashed border-gray-500" /> Somme investie
            </span>
          </div>
          <div
            role="img"
            aria-label={`Valeur des actions sur trois ans : de ${euros(historique[0].valeur)} à ${euros(historique[historique.length - 1].valeur)}. Taux de rendement interne : ${rendement.annees.map(({ annee, taux }) => `${annee}, ${formatRate(taux)}`).join(' ; ')}`}
          >
            <PortfolioChart data={historique} invested={total.achat} annees={rendement.annees} />
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Valeur qu'auraient eue tes actions d'aujourd'hui à chaque date, sans tenir compte des dates d'achat ni des dividendes.
          </p>
        </div>
      )}
      <Returns returns={rendement} history={historique} />
      {reached.length > 0 && <p className="mt-4 text-sm font-medium text-red-600">Seuil de vente atteint : {reached.join(', ')}</p>}
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-medium text-gray-700">Mes actions ({lignes.length})</summary>
        <Lines lines={lignes} />
      </details>
    </>
  )
}

export function PortfolioCard() {
  const [isEditing, setIsEditing] = useState(false)
  const { data, isLoading, isError } = usePortfolio()
  const isEmpty = data?.lignes.length === 0

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-medium text-gray-500">Bourse</h2>
        {data && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            {isEmpty ? 'Ajouter mes actions' : 'Modifier mes actions'}
          </button>
        )}
      </div>
      {isLoading && <div className="mt-4 h-64 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger tes actions.</p>}
      {isEmpty && <p className="mt-2 text-sm text-gray-600">Importe ton tableau Excel pour suivre le cours de tes actions.</p>}
      {data && !isEmpty && <PortfolioContent portfolio={data} />}
      {data && (
        <Modal open={isEditing} onClose={() => setIsEditing(false)} title="Mes actions" wide>
          <PortfolioEditor lines={data.lignes} onSaved={() => setIsEditing(false)} />
        </Modal>
      )}
    </section>
  )
}
