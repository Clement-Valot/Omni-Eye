// frontend/src/pages/ApartmentPage.tsx
import { useState } from 'react'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { APARTMENT_CONFIG } from '@/components/domain/activityDomains'
import { ApartmentSheetCard } from '@/components/domain/ApartmentSheetCard'
import { ChoreManager } from '@/components/domain/ChoreManager'
import { ChoresCard } from '@/components/domain/ChoresCard'
import { FurnishingsCard } from '@/components/domain/FurnishingsCard'
import { HousingExpensesCard } from '@/components/domain/HousingExpensesCard'
import { PurchaseTimelineCard } from '@/components/domain/PurchaseTimelineCard'
import { TodoCard } from '@/components/domain/TodoCard'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatNumber } from '@/utils/format'
import { ActivityEntryList } from './ActivityDomainPage'

const TRENDS: TrendDefinition[] = [
  {
    domain: 'APARTMENT',
    title: (unit) => `Électricité par ${unit}`,
    spec: { kind: 'sum', metric: 'energyKwh' },
    kind: 'bar',
    seriesLabel: 'Électricité',
    formatValue: (v) => `${formatNumber(v)} kWh`,
  },
  {
    domain: 'APARTMENT',
    title: (unit) => `Température moyenne par ${unit}`,
    spec: { kind: 'avg', metric: 'temperatureC' },
    kind: 'line',
    seriesLabel: 'Température',
    formatValue: (v) => `${formatNumber(v)} °C`,
    yDomain: ['auto', 'auto'],
    optional: true,
  },
  {
    domain: 'APARTMENT',
    title: (unit) => `Humidité moyenne par ${unit}`,
    spec: { kind: 'avg', metric: 'humidityPct' },
    kind: 'line',
    seriesLabel: 'Humidité',
    formatValue: (v) => `${formatNumber(v)} %`,
    yDomain: ['auto', 'auto'],
    optional: true,
  },
  {
    domain: 'APARTMENT',
    title: (unit) => `Cycles de lave-vaisselle par ${unit}`,
    spec: { kind: 'sum', metric: 'cycles' },
    kind: 'bar',
    seriesLabel: 'Cycles',
    formatValue: formatNumber,
    optional: true,
  },
]

export function ApartmentPage() {
  const [managing, setManaging] = useState(false)
  const { icon, title, subtitle } = APARTMENT_CONFIG

  return (
    <div className="space-y-6">
      <PageHeader accent="APARTMENT" title={`${icon} ${title}`} subtitle={subtitle} />

      <HousingExpensesCard />
      <ChoresCard onManage={() => setManaging(true)} />
      <TodoCard />
      <FurnishingsCard />
      <DomainTrends definitions={TRENDS} />
      <ActivityEntryList config={APARTMENT_CONFIG} hideWhenEmpty />
      <PurchaseTimelineCard />
      <ApartmentSheetCard />

      <Modal open={managing} onClose={() => setManaging(false)} title="Tâches ménagères">
        <ChoreManager />
      </Modal>
    </div>
  )
}
