import { useState } from 'react'
import { AppleHealthSetup } from '@/components/domain/AppleHealthSetup'
import { ClaudeCard } from '@/components/domain/ClaudeCard'
import { ChromeSetup } from '@/components/domain/ChromeSetup'
import { FileImport } from '@/components/domain/FileImport'
import { LinkySetup } from '@/components/domain/LinkySetup'
import { IntegrationForm } from '@/components/domain/IntegrationForm'
import { INTEGRATIONS, isFileProvider, type IntegrationInfo } from '@/components/domain/integrationCatalog'
import { Modal } from '@/components/ui/Modal'
import { useIntegrations, useRemoveIntegration, useSyncIntegration } from '@/hooks/useIntegrations'
import type { Integration } from '@/types'

const SECONDARY_BUTTON =
  'rounded-lg px-3 py-1.5 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50'

function IntegrationCard({
  info,
  integration,
  onConnect,
}: {
  info: IntegrationInfo
  integration: Integration | undefined
  onConnect: () => void
}) {
  const sync = useSyncIntegration()
  const remove = useRemoveIntegration()
  const isFile = isFileProvider(info.provider)
  // Rien n'est gardé ailleurs que dans la connexion : la couper efface tout.
  const erases = isFile || info.provider === 'chrome_bookmarks'
  const isPush = info.fields.length === 0 && !isFile
  const failure = sync.error?.message ?? remove.error?.message ?? integration?.lastError

  return (
    <li className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900">
            {info.accents.map((accent) => (
              <span key={accent} data-accent={accent} className="h-3 w-3 shrink-0 rounded-full bg-accent" />
            ))}
            {info.name}
          </h2>
          <p className="mt-1 text-sm text-gray-500">{info.imports}</p>
        </div>
        {integration && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
              integration.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}
          >
            {integration.status === 'ERROR' ? 'Erreur' : isFile ? 'Importé' : 'Connecté'}
          </span>
        )}
      </div>

      {integration && (
        <p className="break-words text-xs text-gray-500">
          {integration.accountLabel} ·{' '}
          {integration.lastSyncedAt
            ? `${isPush ? 'dernier envoi' : isFile ? 'dernier import' : 'dernière synchro'} le ${new Date(integration.lastSyncedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`
            : isPush
              ? 'aucun envoi reçu'
              : 'jamais synchronisé'}
        </p>
      )}

      {failure && !sync.isPending && (
        <p role="alert" className="text-sm text-red-600">
          {failure}
        </p>
      )}
      {sync.isSuccess && (
        <p role="status" className="text-sm text-emerald-600">
          {info.provider === 'google_calendar'
            ? 'Agenda à jour'
            : info.provider === 'notion'
              ? 'Page accessible, relue à chaque affichage'
            : sync.data.created + sync.data.updated === 0
              ? 'Rien de nouveau'
              : `${sync.data.created} entrée(s) ajoutée(s), ${sync.data.updated} mise(s) à jour`}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2">
        {integration ? (
          <>
            {!isPush && !isFile && (
              <button
                type="button"
                onClick={() => sync.mutate(info.provider)}
                disabled={sync.isPending}
                className="btn-primary px-3 py-1.5"
              >
                {sync.isPending ? 'Synchronisation…' : 'Synchroniser'}
              </button>
            )}
            <button type="button" onClick={onConnect} className={SECONDARY_BUTTON}>
              {isFile ? 'Importer un fichier' : isPush ? 'Refaire le réglage' : 'Changer la clé'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (erases && !window.confirm(`Supprimer toutes les données importées de ${info.name} ?`)) return
                remove.mutate(info.provider)
              }}
              disabled={remove.isPending}
              className={SECONDARY_BUTTON}
              title={
                erases ? 'Toutes les données importées sont supprimées' : 'La clé est effacée, les entrées déjà importées restent'
              }
            >
              {isFile ? "Annuler l'import" : 'Déconnecter'}
            </button>
          </>
        ) : (
          <button type="button" onClick={onConnect} className="btn-primary px-3 py-1.5">
            {isFile ? 'Importer un fichier' : 'Connecter'}
          </button>
        )}
      </div>
    </li>
  )
}

export function IntegrationsPage() {
  const { data, isLoading, isError } = useIntegrations()
  const [connecting, setConnecting] = useState<IntegrationInfo | null>(null)
  const firstSync = useSyncIntegration()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🔌 Connexions</h1>
        <p className="mt-1 text-sm text-gray-600">
          Tes applications sont lues chaque jour ou par fichier, sans jamais être modifiées. Les clés sont chiffrées.
        </p>
      </div>

      <ClaudeCard />

      {isError && <p className="text-sm text-red-600">Impossible de charger les connexions. Réessaie plus tard.</p>}
      {isLoading && <div className="h-40 animate-pulse rounded-xl bg-gray-100" />}

      {data && (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {INTEGRATIONS.map((info) => (
            <IntegrationCard
              key={info.provider}
              info={info}
              integration={data.find((i) => i.provider === info.provider)}
              onConnect={() => setConnecting(info)}
            />
          ))}
        </ul>
      )}

      <Modal
        open={connecting !== null}
        onClose={() => setConnecting(null)}
        title={connecting ? `${isFileProvider(connecting.provider) ? 'Importer' : 'Connecter'} ${connecting.name}` : ''}
      >
        {connecting?.provider === 'apple_health' && <AppleHealthSetup info={connecting} />}
        {connecting?.provider === 'chrome_bookmarks' && <ChromeSetup info={connecting} />}
        {connecting?.provider === 'linky' && <LinkySetup info={connecting} />}
        {connecting && isFileProvider(connecting.provider) && (
          <FileImport key={connecting.provider} info={connecting} provider={connecting.provider} />
        )}
        {connecting && connecting.fields.length > 0 && (
          <IntegrationForm
            key={connecting.provider}
            info={connecting}
            onSuccess={() => {
              // Premier import sans attendre le cron ; un échec s'affiche sur la carte.
              firstSync.mutate(connecting.provider)
              setConnecting(null)
            }}
          />
        )}
      </Modal>
    </div>
  )
}
