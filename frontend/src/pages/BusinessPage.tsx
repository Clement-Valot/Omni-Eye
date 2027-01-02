// frontend/src/pages/BusinessPage.tsx
import { BusinessNotes } from '@/components/domain/business/BusinessNotes'
import { SubGoalsCard } from '@/components/domain/harada/SubGoalsCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'

export function BusinessPage() {
  return (
    <div data-accent="BUSINESS" className="space-y-4">
      <PageHeader accent="BUSINESS" title="💼 Business et Projets" subtitle="Idées, projets et organisation" />

      <SubGoalsCard domain="BUSINESS" />

      <Tabs
        label="Sections de la page Business et Projets"
        tabs={[
          { id: 'projets', label: 'Idées et projets', render: () => <BusinessNotes section="projet" /> },
          { id: 'organisation', label: 'Organisation', render: () => <BusinessNotes section="organisation" /> },
        ]}
      />
    </div>
  )
}
