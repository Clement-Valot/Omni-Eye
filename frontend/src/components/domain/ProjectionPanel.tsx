// frontend/src/components/domain/ProjectionPanel.tsx
//
// Contenu de la fenêtre « Projections ».
import { SliceKey } from '@/components/charts/CategoryPie'
import { ProjectionChart, PROJECTION_SERIES } from '@/components/charts/ProjectionChart'
import { useFinancePlan } from '@/hooks/useAgents'
import { AVERAGE_INFLATION_PCT, balancedScenario, projectedCapital, realValue } from '@/utils/agentActions'
import { formatNumber, formatWholeCurrency } from '@/utils/format'

export function ProjectionPanel() {
  const { plan, isLoading, isError } = useFinancePlan()
  const projection = plan?.projection
  const scenario = projection && balancedScenario(projection)
  if (isLoading) return <div className="h-72 animate-pulse rounded-lg bg-gray-100" />
  if (isError) return <p className="text-sm text-red-600">Impossible de charger la projection.</p>
  if (!projection || !scenario) {
    return <p className="text-sm text-gray-600">Aucune projection pour l'instant. Demande-la à Gauthiériche dans Claude.</p>
  }

  const { devise, capitalDepart, annees } = projection
  const thisYear = new Date().getFullYear()
  const data = Array.from({ length: annees + 1 }, (_, years) => {
    const epargne = projectedCapital(capitalDepart, scenario.versementMensuel, 0, years)
    return {
      year: thisYear + years,
      investi: projectedCapital(capitalDepart, scenario.versementMensuel, scenario.rendementAnnuelPct, years),
      epargne,
      epargneReelle: realValue(epargne, AVERAGE_INFLATION_PCT, years),
    }
  })
  const last = data[annees]

  return (
    <div>
      <p className="text-sm font-medium text-gray-500">
        Scénario {scenario.nom.toLowerCase()}, dans {annees} an{annees > 1 && 's'}
      </p>
      <dl className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PROJECTION_SERIES.map(({ key, label, slot }) => (
          <div key={key}>
            <dt className="flex items-center gap-2 text-sm text-gray-600">
              <SliceKey slot={slot} />
              {label}
            </dt>
            <dd className="text-2xl font-bold text-gray-900">{formatWholeCurrency(last[key], devise)}</dd>
          </div>
        ))}
      </dl>
      <div
        role="img"
        aria-label={`En ${last.year} : ${PROJECTION_SERIES.map(({ key, label }) => `${label.toLowerCase()} ${formatWholeCurrency(last[key], devise)}`).join(', ')}`}
        className="mt-3"
      >
        <ProjectionChart data={data} currency={devise} />
      </div>
      <p className="mt-3 text-sm text-gray-600">
        {formatWholeCurrency(scenario.versementMensuel, devise)} par mois à {formatNumber(scenario.rendementAnnuelPct)} % par an
        si tu investis, avant impôts : une hypothèse, pas une promesse. Après inflation : ce que ton épargne permettrait
        d'acheter aux prix d'aujourd'hui, avec {formatNumber(AVERAGE_INFLATION_PCT)} % d'inflation par an (moyenne Insee
        2006-2025).
      </p>
      <details className="mt-2 text-sm text-gray-600">
        <summary className="cursor-pointer font-medium text-gray-700">Hypothèse de Gauthiériche</summary>
        <p className="mt-1 break-words">{scenario.hypothese}</p>
      </details>
    </div>
  )
}
