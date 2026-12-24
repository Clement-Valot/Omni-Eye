// frontend/src/components/domain/FileImport.tsx
//
// Dépôt d'un export : lecture dans le navigateur, aperçu, puis envoi.
import { useState } from 'react'
import { useImportFile, useReadExport } from '@/hooks/useIntegrations'
import type { FileProvider } from '@/types'
import { formatDay } from '@/utils/date'
import type { IntegrationInfo } from './integrationCatalog'

export function FileImport({ info, provider }: { info: IntegrationInfo; provider: FileProvider }) {
  const read = useReadExport(provider)
  const save = useImportFile(provider)
  const [inputKey, setInputKey] = useState(0)
  const error = read.error ?? save.error
  const day = (date: string) => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' })

  if (save.data) {
    const { created, updated } = save.data
    return (
      <p role="status" className="text-sm text-emerald-600">
        {created + updated === 0
          ? provider === 'tv_time'
            ? 'Listes à jour, aucun nouveau visionnage daté.'
            : 'Rien de nouveau : tout était déjà importé.'
          : `${created.toLocaleString('fr-FR')} entrée(s) ajoutée(s), ${updated.toLocaleString('fr-FR')} mise(s) à jour.`}
      </p>
    )
  }

  return (
    <div className="space-y-4 text-sm text-gray-600">
      <p>{info.help}</p>
      <a href={info.helpUrl} target="_blank" rel="noreferrer" className="inline-block font-medium text-brand-700 underline">
        {info.helpLabel}
      </a>
      <div>
        <label htmlFor="import-file" className="block text-sm font-medium text-gray-700">
          Fichier reçu (tous ensemble s'il y en a plusieurs)
        </label>
        <input
          key={inputKey}
          id="import-file"
          type="file"
          multiple
          disabled={read.isPending || save.isPending}
          onChange={(e) => {
            save.reset()
            if (e.target.files?.length) read.mutate([...e.target.files])
          }}
          className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-medium file:text-gray-700"
        />
      </div>
      {read.isPending && <p role="status">Lecture du fichier…</p>}
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-700">
          {error.message}
        </div>
      )}
      {read.data && (
        <div className="space-y-3 rounded-lg bg-gray-50 p-4">
          <p className="text-gray-800">
            {read.data.summary}
            {read.data.items.length > 0 &&
              `, du ${day(read.data.items[0].date)} au ${day(read.data.items[read.data.items.length - 1].date)}`}
            .
          </p>
          {read.data.warning && <p>{read.data.warning}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => save.mutate(read.data)}
              disabled={save.isPending}
              className="btn-primary px-4 py-2"
            >
              {save.isPending ? 'Import en cours…' : 'Importer'}
            </button>
            <button
              type="button"
              onClick={() => {
                read.reset()
                save.reset()
                setInputKey((key) => key + 1)
              }}
              disabled={save.isPending}
              className="rounded-lg px-3 py-2 font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-100"
            >
              Choisir un autre fichier
            </button>
          </div>
        </div>
      )}
      <p className="text-xs text-gray-500">
        Le fichier est lu sur ton appareil et n'est pas envoyé. {info.privacy}
      </p>
    </div>
  )
}
