// frontend/src/pages/PrivacyPage.tsx
//
// Page publique minimaliste, hors AppLayout/ProtectedRoute — requise par le
// formulaire d'enregistrement d'application Production d'Enable Banking
// (voir décision agrégation Finance). Contenu volontairement court : Omni Eye
// est un projet personnel mono-utilisateur, pas un produit commercial.
export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-gray-800">
      <h1 className="text-2xl font-bold text-gray-900">Politique de confidentialité — Omni Eye</h1>
      <p className="mt-2 text-sm text-gray-500">Dernière mise à jour : 23 août 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-gray-900">Qui gère cette application</h2>
          <p className="mt-2">
            Omni Eye est un projet personnel, développé et utilisé par une seule personne
            (Clément Valot) pour son propre suivi d'activités quotidiennes. Ce n'est pas un
            produit commercial et il n'a pas d'autres utilisateurs. Contact :{' '}
            <a href="mailto:val.croissy@gmail.com" className="text-brand-600 underline">
              val.croissy@gmail.com
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Données collectées</h2>
          <p className="mt-2">
            L'application stocke les données que son unique utilisateur y saisit lui-même
            (sport, santé, nutrition, finance…), ainsi que — pour le domaine Finance — les
            soldes de comptes bancaires récupérés via Enable Banking, un prestataire
            d'agrégation régulé (AISP) sous la directive européenne DSP2. L'accès à chaque
            compte bancaire est autorisé explicitement par l'utilisateur via le parcours
            d'authentification de sa propre banque ; Omni Eye ne voit et ne stocke jamais
            d'identifiants ou mots de passe bancaires — uniquement des jetons de session
            techniques fournis par Enable Banking et les soldes obtenus via son API.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Utilisation des données</h2>
          <p className="mt-2">
            Les données servent exclusivement à afficher un tableau de bord personnel à
            l'utilisateur. Elles ne sont ni vendues, ni partagées, ni utilisées à des fins
            publicitaires ou analytiques par un tiers.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Hébergement et sécurité</h2>
          <p className="mt-2">
            Les données sont stockées dans une base PostgreSQL hébergée par Supabase (Union
            européenne). L'accès à l'application est protégé par authentification (Supabase
            Auth), chaque requête est scopée à l'utilisateur, et les échanges transitent en
            HTTPS.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Conservation et suppression</h2>
          <p className="mt-2">
            Les données sont conservées tant que l'utilisateur utilise l'application. Une
            connexion bancaire peut être révoquée à tout moment depuis l'application ; les
            données déjà synchronisées peuvent être supprimées entrée par entrée.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900">Contact</h2>
          <p className="mt-2">
            Pour toute question :{' '}
            <a href="mailto:val.croissy@gmail.com" className="text-brand-600 underline">
              val.croissy@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  )
}
