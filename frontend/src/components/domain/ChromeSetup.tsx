// frontend/src/components/domain/ChromeSetup.tsx
//
// Réglage des favoris Chrome : une extension privée, préparée avec la clé
// d'envoi, à charger une fois dans Chrome (code dans src/extension/).
import { useMutation } from '@tanstack/react-query'
import { useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

export function ChromeSetup({ info }: { info: IntegrationInfo }) {
  const connect = useConnectIntegration()
  const download = useMutation({
    mutationFn: async () => {
      const { token } = await connect.mutateAsync({ provider: info.provider, credentials: {} })
      if (!token) throw new Error("La clé n'a pas été créée. Réessaie plus tard.")
      const { buildExtension, downloadBlob } = await import('@/utils/chromeExtension')
      downloadBlob(await buildExtension(window.location.origin, token), 'omni-eye-favoris.zip')
    },
  })

  return (
    <div className="space-y-4 text-sm text-gray-600">
      <p>{info.help}</p>
      {download.error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-700">
          {download.error.message}
        </div>
      )}
      <button
        type="button"
        onClick={() => download.mutate()}
        disabled={download.isPending}
        className="w-full btn-primary px-4 py-2.5"
      >
        {download.isPending ? 'Préparation…' : "Télécharger l'extension"}
      </button>
      {download.isSuccess && (
        <p role="status" className="text-emerald-600">
          Extension téléchargée. Si une ancienne version est installée, remplace-la : sa clé ne marche plus.
        </p>
      )}
      <ol className="list-decimal space-y-2 pl-5">
        <li>Décompresse l'archive et range le dossier à un endroit où il restera : Chrome le relit à chaque démarrage.</li>
        <li>
          Dans Chrome, ouvre <code>chrome://extensions</code> et active le « Mode développeur », en haut à droite.
        </li>
        <li>Clique sur « Charger l'extension non empaquetée » et choisis le dossier.</li>
        <li>Recharge la page Favoris : tes sites y sont déjà.</li>
      </ol>
      <p>
        L'envoi se fait ensuite tout seul, toutes les heures et à chaque favori ajouté. Le dossier contient ta clé
        d'envoi : ne le partage pas.
      </p>
      <a href={info.helpUrl} target="_blank" rel="noreferrer" className="inline-block font-medium text-brand-700 underline">
        {info.helpLabel}
      </a>
    </div>
  )
}
