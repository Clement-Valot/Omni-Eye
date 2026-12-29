// frontend/src/pages/ConsentPage.tsx
//
// Page où Supabase envoie une application qui demande l'accès à Omni Eye
// (Authentication > OAuth Server > Authorization Path : /oauth/consent).
import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAccessRequest, useAnswerAccessRequest } from '@/hooks/useAgents'

export function ConsentPage() {
  const [params] = useSearchParams()
  const authorizationId = params.get('authorization_id') ?? ''
  const request = useAccessRequest(authorizationId)
  const answer = useAnswerAccessRequest(authorizationId)

  // Accès déjà accordé : retour direct dans Claude.
  const redirectUrl = request.data?.status === 'granted' ? request.data.redirectUrl : null
  useEffect(() => {
    if (redirectUrl) window.location.replace(redirectUrl)
  }, [redirectUrl])

  const failure = authorizationId ? (request.error ?? answer.error)?.message : 'Demande incomplète : relance-la depuis Claude.'
  const isLeaving = answer.isPending || answer.isSuccess

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-gray-100 px-4">
      <div className="w-full max-w-md rounded-2xl bg-surface p-8 shadow-lg">
        <img src="/favicon.svg" alt="" className="mx-auto h-12 w-12" />
        <h1 className="mt-4 text-center text-xl font-bold text-gray-900">Donner accès à Claude</h1>

        {failure && (
          <div role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {failure}
          </div>
        )}

        {request.data?.status === 'pending' && (
          <>
            <p className="mt-4 text-sm text-gray-600">Claude pourra, avec le compte {request.data.account} :</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>lire tes séances et leurs commentaires, tes objectifs sportifs et ta récupération (sommeil, stress, fréquence cardiaque, pas) ;</li>
              <li>lire tes soldes, tes opérations bancaires et leurs commentaires, tes actions en bourse, tes placements (SCPI, PER, assurance vie) et tes objectifs financiers, numéros de compte masqués ;</li>
              <li>lire tes repas, tes recettes, tes aliments et tes besoins nutritionnels par jour, sans ton poids ;</li>
              <li>publier le programme de Turabdos dans la page Sport, les actions à faire et les seuils de vente de Gauthiériche dans la page Finance, et les aliments, les recettes et le menu de l'agent nutrition dans la page Nutrition.</li>
            </ul>
            <p className="mt-4 text-sm text-gray-600">
              Les outils du connecteur ne donnent pas tes autres pages, ne modifient pas tes séances, tes opérations ni les repas que tu as choisis, et ne passent aucun ordre bancaire. Tu peux couper l'accès dans Connexions.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => answer.mutate(false)}
                disabled={isLeaving}
                className="flex-1 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 disabled:opacity-50"
              >
                Refuser
              </button>
              <button
                type="button"
                onClick={() => answer.mutate(true)}
                disabled={isLeaving}
                className="btn-primary flex-1 px-4 py-2.5"
              >
                {isLeaving ? 'Retour à Claude…' : 'Autoriser'}
              </button>
            </div>
          </>
        )}

        {!failure && request.data?.status !== 'pending' && (
          <p role="status" className="mt-6 text-center text-sm text-gray-500">
            {redirectUrl ? 'Accès déjà accordé, retour à Claude…' : 'Vérification de la demande…'}
          </p>
        )}

        <p className="mt-6 text-center text-sm">
          <Link to="/dashboard" className="font-medium text-brand-700 underline">
            Retour à Omni Eye
          </Link>
        </p>
      </div>
    </div>
  )
}
