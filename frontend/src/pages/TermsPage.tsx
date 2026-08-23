// frontend/src/pages/TermsPage.tsx
//
// Page publique minimaliste, hors AppLayout/ProtectedRoute — requise par le
// formulaire d'enregistrement d'application Production d'Enable Banking
// (voir décision agrégation Finance). Contenu volontairement court : Omni Eye
// est un projet personnel mono-utilisateur, pas un produit commercial.
export function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-gray-800">
      <h1 className="text-2xl font-bold text-gray-900">Conditions d'utilisation — Omni Eye</h1>
      <p className="mt-2 text-sm text-gray-500">Dernière mise à jour : 23 août 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-gray-900">Nature du service</h2>
          <p className="mt-2">
            Omni Eye est une application personnelle de suivi d'activités quotidiennes
            (sport, santé, nutrition, finance…), développée et utilisée par une seule
            personne (Clément Valot). Elle n'est pas distribuée, vendue ni ouverte à
            d'autres utilisateurs.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Agrégation bancaire</h2>
          <p className="mt-2">
            Le domaine Finance peut, à la demande explicite de l'utilisateur, se connecter à
            ses propres comptes bancaires via Enable Banking, prestataire tiers régulé
            (AISP, agrément DSP2) pour récupérer en lecture seule des soldes de comptes.
            Aucune opération de paiement n'est initiée par Omni Eye. L'utilisateur peut
            révoquer cet accès à tout moment.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Absence de garantie</h2>
          <p className="mt-2">
            L'application est fournie telle quelle, sans garantie d'exactitude, de
            disponibilité ou d'absence d'erreur. Les données affichées (notamment les soldes
            agrégés) ne constituent pas un conseil financier et ne doivent pas être utilisées
            comme seule source pour une décision financière.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Droit applicable</h2>
          <p className="mt-2">Droit français.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Contact</h2>
          <p className="mt-2">
            <a href="mailto:val.croissy@gmail.com" className="text-brand-600 underline">
              val.croissy@gmail.com
            </a>
          </p>
        </section>
      </div>
    </div>
  )
}
