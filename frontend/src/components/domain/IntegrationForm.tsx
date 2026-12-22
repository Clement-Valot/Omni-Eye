import { FormEvent, useState } from 'react'
import { useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

export function IntegrationForm({ info, onSuccess }: { info: IntegrationInfo; onSuccess: () => void }) {
  const connect = useConnectIntegration()
  const [values, setValues] = useState<Record<string, string>>({})

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    connect.mutate({ provider: info.provider, credentials: values }, { onSuccess })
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
            value={values[field.name] ?? ''}
            onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
            placeholder={field.placeholder}
            className="mt-1 block w-full form-field"
          />
        </div>
      ))}

      {connect.error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {connect.error.message}
        </div>
      )}

      <button type="submit" disabled={connect.isPending} className="w-full btn-primary px-4 py-2.5">
        {connect.isPending ? 'Vérification…' : 'Connecter'}
      </button>
    </form>
  )
}
