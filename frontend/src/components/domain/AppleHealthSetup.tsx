// frontend/src/components/domain/AppleHealthSetup.tsx
//
// Apple Health n'a pas d'API web : c'est l'iPhone qui envoie. Les liens
// préremplissent les deux automatisations dans Health Auto Export.
// https://help.healthyapps.dev/en/health-auto-export/automations/deep-link
import { useState } from 'react'
import { useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

const METRICS = ['Step Count', 'Weight & Body Mass', 'Body Fat Percentage', 'Resting Heart Rate', 'Sleep Analysis']

function automationLink(url: string, token: string, options: Record<string, string>): string {
  const params: Record<string, string> = {
    url,
    // datatype avant les options qui en dépendent, format avant aggregatedata.
    ...options,
    // Sept jours complets, relus à chaque envoi : un iPhone resté éteint
    // rattrape son retard, et un compteur de pas n'arrive jamais à moitié.
    period: 'previous7days',
    syncinterval: 'hours',
    syncquantity: '6',
    notifywhenrun: 'false',
    notifyonupdate: 'false',
    enabled: 'true',
    headers: `Authorization,Bearer ${token}`,
  }
  // encodeURIComponent et non URLSearchParams, qui écrit les espaces en « + ».
  // Les virgules séparent les listes : laissées telles quelles, comme dans la doc.
  const encode = (value: string) => encodeURIComponent(value).replaceAll('%2C', ',')
  const query = Object.entries(params).map(([key, value]) => `${key}=${encode(value)}`)
  return `com.HealthExport://automation?${query.join('&')}`
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const id = `apple-health-${label}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      setCopied(false) // Presse-papiers refusé : le champ reste sélectionnable.
    }
  }

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-700">
        {label}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="block w-full min-w-0 form-field"
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="shrink-0 rounded-lg px-3 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
        >
          {copied ? 'Copié' : 'Copier'}
        </button>
      </div>
    </div>
  )
}

export function AppleHealthSetup({ info }: { info: IntegrationInfo }) {
  const connect = useConnectIntegration()
  const token = connect.data?.token
  const url = `${window.location.origin}/api/integrations/apple_health/ingest`

  if (!token) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-500">{info.help}</p>
        <a
          href={info.helpUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm font-medium text-brand-700 underline"
        >
          {info.helpLabel}
        </a>
        <p className="text-sm text-gray-500">
          Ouvre cette page sur ton iPhone pour que le réglage se remplisse tout seul. Si un réglage existe déjà, il
          cessera de fonctionner.
        </p>
        {connect.error && (
          <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {connect.error.message}
          </div>
        )}
        <button
          type="button"
          onClick={() => connect.mutate({ provider: info.provider, credentials: {} })}
          disabled={connect.isPending}
          className="w-full btn-primary px-4 py-2.5"
        >
          {connect.isPending ? 'Création…' : 'Créer le réglage'}
        </button>
      </div>
    )
  }

  const metricsLink = automationLink(url, token, {
    name: 'Omni Eye mesures',
    datatype: 'healthMetrics',
    format: 'json',
    exportversion: 'v2',
    metrics: METRICS.join(','),
    aggregatedata: 'true',
    interval: 'days',
    aggregatesleep: 'true',
  })
  const workoutsLink = automationLink(url, token, {
    name: 'Omni Eye séances',
    datatype: 'workouts',
    format: 'json',
    exportversion: 'v2',
    includeroutes: 'false',
    includeworkoutmetadata: 'false',
  })

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        Garde cette fenêtre ouverte : la clé ne sera plus affichée. Sur l'iPhone, ouvre les deux liens, vérifie que
        chaque automatisation est activée, puis enregistre-la.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a href={metricsLink} className="btn-primary px-4 py-2.5 text-center">
          1. Ajouter les mesures
        </a>
        <a href={workoutsLink} className="btn-primary px-4 py-2.5 text-center">
          2. Ajouter les séances
        </a>
      </div>
      <p className="text-sm text-gray-500">
        Pour tester, touche « Run Now » dans Health Auto Export. « Manual Upload » envoie l'historique.
      </p>
      <details className="text-sm text-gray-500">
        <summary className="cursor-pointer font-medium text-gray-700">Réglage à la main</summary>
        <div className="mt-3 space-y-3">
          <CopyField label="Adresse" value={url} />
          <CopyField label="En-tête Authorization" value={`Bearer ${token}`} />
          <p>Format JSON version 2, données résumées par jour, sur les 7 jours précédents.</p>
        </div>
      </details>
    </div>
  )
}
