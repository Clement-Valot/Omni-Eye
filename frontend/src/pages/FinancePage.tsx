// frontend/src/pages/FinancePage.tsx
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { WealthTrends } from '@/components/charts/WealthTrends'
import { BankConnections } from '@/components/domain/BankConnections'
import { BudgetCard } from '@/components/domain/BudgetCard'
import { GauthiericheCard } from '@/components/domain/GauthiericheCard'
import { InvestmentReminder, InvestmentsCard } from '@/components/domain/InvestmentsCard'
import { PortfolioCard } from '@/components/domain/PortfolioCard'
import { ProjectionPanel } from '@/components/domain/ProjectionPanel'
import { RecurringTimeline } from '@/components/domain/RecurringTimeline'
import { TransactionList } from '@/components/domain/TransactionList'
import { Modal } from '@/components/ui/Modal'
import { DomainTasksCard } from '@/components/domain/DomainTasksCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useBankConnections } from '@/hooks/useBankConnections'

// Lit ?bank_connection=success|error déposé par le callback PSD2 du backend et
// nettoie l'URL pour ne pas le relire au prochain chargement.
function useBankCallback(): 'success' | 'error' | null {
  const [status, setStatus] = useState<'success' | 'error' | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const value = params.get('bank_connection')
    if (value === 'success' || value === 'error') {
      setStatus(value)
      params.delete('bank_connection')
      const query = params.toString()
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
    }
  }, [])

  return status
}

type OpenWindow = 'banks' | 'projections' | 'recurring' | 'statement' | null

const CARD_BUTTON =
  'rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50'

export function FinancePage() {
  const [open, setOpen] = useState<OpenWindow>(null)
  const close = () => setOpen(null)
  const [, setParams] = useSearchParams()
  // La fenêtre du relevé appartient à l'onglet Placements.
  const openStatement = () => {
    setParams({ onglet: 'placements' })
    setOpen('statement')
  }
  const callback = useBankCallback()
  const connections = useBankConnections()
  const broken = connections.data?.filter(({ status }) => status === 'ERROR' || status === 'EXPIRED') ?? []

  // Retour de la banque : la fenêtre s'ouvre sur le bouton Synchroniser.
  useEffect(() => {
    if (callback === 'success') setOpen('banks')
  }, [callback])

  return (
    <div data-accent="FINANCE" className="space-y-4">
      <PageHeader
        accent="FINANCE"
        title="💰 Finance"
        subtitle="Patrimoine, budget et plan d'action"
        actionLabel="Connecter une banque"
        onAction={() => setOpen('banks')}
      />

      {callback === 'error' && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          La connexion bancaire a échoué. Réessaie, ou vérifie la configuration Enable Banking.
        </div>
      )}
      {callback !== 'error' && broken.length > 0 && (
        <p className="text-sm text-red-600">
          {[...new Set(broken.map(({ aspspName }) => aspspName))].join(', ')} : la synchronisation ne fonctionne plus.{' '}
          <button type="button" onClick={() => setOpen('banks')} className="font-medium underline">
            Voir la connexion
          </button>
        </p>
      )}

      <DomainTasksCard domain="FINANCE" />

      <InvestmentReminder onOpen={openStatement} />

      <Tabs
        label="Sections de la page Finance"
        tabs={[
          {
            id: 'patrimoine',
            label: 'Patrimoine',
            render: () => (
              <WealthTrends
                actions={
                  <>
                    <button type="button" onClick={() => setOpen('projections')} className={CARD_BUTTON}>
                      Projections
                    </button>
                    <button type="button" onClick={() => setOpen('recurring')} className={CARD_BUTTON}>
                      Récurrence
                    </button>
                  </>
                }
              />
            ),
          },
          {
            id: 'budget',
            label: 'Budget',
            render: () => (
              <div className="space-y-4">
                <BudgetCard />
                <TransactionList />
              </div>
            ),
          },
          {
            id: 'placements',
            label: 'Placements',
            render: () => (
              <div className="space-y-4">
                <PortfolioCard />
                <InvestmentsCard isAdding={open === 'statement'} onAdd={() => setOpen('statement')} onClose={close} />
              </div>
            ),
          },
          { id: 'actions', label: 'Actions', render: () => <GauthiericheCard /> },
        ]}
      />

      <Modal open={open === 'banks'} onClose={close} title="Connecter une banque">
        <BankConnections />
      </Modal>
      <Modal open={open === 'projections'} onClose={close} title="Projections" wide>
        <ProjectionPanel />
      </Modal>
      <Modal open={open === 'recurring'} onClose={close} title="Dépenses récurrentes" wide>
        <RecurringTimeline />
      </Modal>
    </div>
  )
}
