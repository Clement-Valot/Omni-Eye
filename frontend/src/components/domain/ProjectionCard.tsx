// frontend/src/components/domain/ProjectionCard.tsx
import { ProjectionChart } from '@/components/charts/ProjectionChart'
import { useFinancePlan } from '@/hooks/useAgents'
import { balancedScenario, projectedCapital } from '@/utils/agentActions'
import { formatNumber, formatWholeCurrency } from '@/utils/format'

export function ProjectionCard() {
  const { plan } = useFinancePlan()
  const projection = plan?.projection
  const scenario = projection && balancedScenario(projection)
  if (!projection || !scenario) return null

  const { devise, capitalDepart, annees } = projection
  const thisYear = new Date().getFullYear()
  const data = Array.from({ length: annees + 1 }, (_, years) => ({
    year: thisYear + years,
    capital: projectedCapital(capitalDepart, scenario.versementMensuel, scenario.rendementAnnuelPct, years),
  }))

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="text-sm font-medium text-gray-500">Projection, scénario {scenario.nom.toLowerCase()}</h2>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-bold text-gray-900">{formatWholeCurrency(data[annees].capital, devise)}</span>
        <span className="text-xs text-gray-500">
          dans {annees} an{annees > 1 && 's'}
        </span>
      </p>
      <div
        role="img"
        aria-label={`De ${formatWholeCurrency(capitalDepart, devise)} aujourd'hui à ${formatWholeCurrency(data[annees].capital, devise)} en ${thisYear + annees}`}
        className="mt-3"
      >
        <ProjectionChart data={data} currency={devise} />
      </div>
      <p className="mt-3 text-sm text-gray-600">
        {formatWholeCurrency(scenario.versementMensuel, devise)} par mois à {formatNumber(scenario.rendementAnnuelPct)} % par an,
        avant impôts et inflation : une hypothèse, pas une promesse.
      </p>
      <details className="mt-2 text-sm text-gray-600">
        <summary className="cursor-pointer font-medium text-gray-700">Hypothèse de Gauthiériche</summary>
        <p className="mt-1 break-words">{scenario.hypothese}</p>
      </details>
    </section>
  )
}
