import { FormEvent, useState } from 'react'
import { useAuthorizeIntegration, useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

export function IntegrationForm({ info, onSuccess }: { info: IntegrationInfo; onSuccess: () => void }) {
  const connect = useConnectIntegration()
  const authorize = useAuthorizeIntegration()
  const approval = authorize.data
  const pending = connect.isPending || authorize.isPending
  const error = connect.error ?? authorize.error
  const [values, setValues] = useState<Record<string, string>>({})

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (info.needsApproval && !approval) {
      authorize.mutate({ provider: info.provider, credentials: values })
      return
    }
    const credentials = approval ? { ...values, deviceCode: approval.deviceCode } : values
    connect.mutate({ provider: info.provider, credentials }, { onSuccess })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-gray-500">{info.help}</p>
      <a
        href={info.helpUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-block text-sm font-medium text-brand-700 underline"
      >
        {info.helpLabel}
      </a>

      {info.fields.map((field) => (
        <div key={field.name}>
          <label htmlFor={`integration-${field.name}`} className="block text-xs font-medium text-gray-700">
            {field.label}
          </label>
          <input
            id={`integration-${field.name}`}
            type={field.secret ? 'password' : 'text'}
            autoComplete="off"
            required
            readOnly={approval !== undefined}
            value={values[field.name] ?? ''}
            onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
            placeholder={field.placeholder}
            className="mt-1 block w-full form-field"
          />
        </div>
      ))}

      {approval && (
        <div className="space-y-2 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
          <p>
            Valide l'accès sur la page de l'application dans les {Math.round(approval.expiresInSeconds / 60)} minutes. Si un
            code est demandé, saisis <strong className="font-mono">{approval.userCode}</strong>. Reviens ensuite ici.
          </p>
          <a
            href={approval.verificationUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block font-medium text-brand-700 underline"
          >
            Ouvrir la page d'autorisation
          </a>
          <button
            type="button"
            onClick={() => {
              authorize.reset()
              connect.reset()
            }}
            className="block font-medium text-gray-600 underline"
          >
            Recommencer
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.message}
        </div>
      )}

      <button type="submit" disabled={pending} className="w-full btn-primary px-4 py-2.5">
        {pending ? 'Vérification…' : approval ? "J'ai validé l'accès" : info.needsApproval ? 'Continuer' : 'Connecter'}
      </button>
    </form>
  )
}
