# ADR 007 : agents IA par page

**Date** : 2026-12-24 · **Statut** : accepté (agents dans Claude, résultats dans Omni Eye)

## Contexte

Un agent par page (Turabdos pour Sport, puis sept autres), construit et utilisé
dans Claude, sans coût en plus de l'abonnement existant.

## Décisions

1. **Omni Eye est un serveur MCP**, ajouté dans Claude comme connecteur
   personnalisé. Un chat intégré demanderait l'API Claude, facturée à part.
   Contrepartie : la conversation se passe dans Claude, Omni Eye n'affiche que
   le résultat publié.
2. **MCP écrit à la main** (`controllers/mcp.controller.ts`) : `initialize`,
   `tools/list`, `tools/call`, sans session ni flux. Le SDK officiel apporterait
   surtout des transports à état, inutiles sur un Worker ; son client sert à
   vérifier la conformité.
3. **OAuth tenu par Supabase Auth** (serveur OAuth 2.1, bêta, gratuit), avec
   enregistrement dynamique. Omni Eye n'a que la page `/oauth/consent`. Elle ne
   renvoie que vers `claude.ai` ou `claude.com` : le nom d'une application
   enregistrée est libre, son adresse de retour ne l'est pas.
4. **Deux sortes de jetons, deux portes** (`middleware/auth.ts`). Un jeton OAuth
   porte `client_id` : accepté sur `/api/mcp` seulement. Une session Omni Eye est
   acceptée partout ailleurs. Sans ce tri, le jeton de Claude ouvrirait toute l'API.
5. **Outils étroits** : chaque agent a un outil de lecture limité à sa page et un
   outil de publication limité à son encart. Aucun ne modifie les entrées.
   Turabdos reçoit la récupération, mais ni le poids ni la masse grasse.
6. **Une publication remplace la précédente en entier**, validée par Zod et
   affichée en texte brut.
7. **Une séance terminée devient une entrée Sport** (`metrics.programme` : séries
   prévues et cochées, commentaire dans `notes`). Elle quitte l'encart, se
   retrouve dans l'historique, et Turabdos la relit. Supprimer l'entrée remet la
   séance dans l'encart.
8. **Les cases cochées restent dans l'appareil jusqu'à la fin de la séance** :
   aucune attente ni perte en salle sans réseau. Contrepartie : une séance
   commencée sur le téléphone n'est pas visible en cours sur l'ordinateur.
9. **Actions d'agent** (Gauthiériche, puis les suivants) : une action terminée
   rejoint un journal par agent (`integrations`, `agent_<id>_journal`), relu par
   l'agent avec le commentaire. Pas une entrée Finance : ce n'est pas un solde.
10. **L'agent donne les hypothèses, Omni Eye calcule.** Totaux mensuels, dépenses
    par catégorie et projection ne dépendent jamais d'un calcul du modèle. Les
    numéros de compte sont masqués.
11. **L'utilisateur classe ses dépenses, pas l'agent** (25/12/2026, remplace les
    mots-clés publiés par Gauthiériche). La catégorie est posée sur
    `transactions.category` pour toutes les opérations du même libellé, une fois
    retirés dates, références et numéros (`lib/categories.ts`). Il n'y a pas de
    table de règles : à la synchro, une nouvelle opération reprend la catégorie
    de la plus récente du même libellé. Contrepartie : pas d'exception pour un
    seul achat chez un commerçant déjà classé. Les virements entre ses propres
    comptes sont reconnus par paire et sortent des dépenses.

12. **Commentaires d'opérations** dans `integrations.state` (`transaction_notes`), par
    identifiant d'opération, transmis à l'agent. Pas une colonne : elle demanderait
    une migration. Contrepartie : reconnecter une banque change les identifiants,
    les commentaires restent sur les anciennes opérations.

## Ajouter un agent

Schéma dans `agents/registry.ts`, outils dans `agents/tools.ts`, encart dans la
page, et texte de `ConsentPage` à compléter : un accès déjà accordé couvre aussi
les nouveaux outils, il faut donc prévenir l'utilisateur.

## Dette assumée

- Les dépenses récurrentes sont déduites des opérations (`lib/recurring.ts`), sans
  saisie : deux mois au moins, même bénéficiaire, montant à 10 % près, jour à
  4 jours près. Une dépense annuelle ou à montant très variable n'apparaît pas.
- Les revenus sont les rentrées hors virements internes et remboursements. Le
  virement d'un proche compte comme revenu, sauf s'il est classé dans une
  catégorie : il réduit alors cette dépense.
- Reconnecter une banque crée un nouveau compte : les 90 derniers jours et
  l'ancien solde comptent alors deux fois. À traiter avant le prochain
  renouvellement de consentement, avec l'identifiant stable d'Enable Banking.
- Les soldes d'avant la première synchro sont reconstitués à partir des
  opérations (`stats.service.ts`) : justes si la banque les a toutes transmises.
- La publication est rangée dans `integrations.state` (`agent_<id>`) pour éviter
  une migration : pas d'historique. Une table dédiée si le besoin apparaît.
- Un seul connecteur pour tous les agents : c'est la consigne de chaque projet
  Claude qui réserve ses outils à un agent, pas le serveur.
- Les portées OAuth de Supabase ne limitent pas l'accès à la base : un jeton de
  Claude volé chez son détenteur pourrait lire les tables par l'API REST de
  Supabase, dans la limite des lignes de l'utilisateur (RLS). Correctif possible :
  une policy restrictive refusant `client_id`, par migration.
- Couper l'accès révoque le renouvellement ; un jeton déjà émis reste valable
  jusqu'à son expiration (une heure par défaut).
- Une séance terminée dans Omni Eye et enregistrée aussi par la montre compte
  deux fois : l'une des deux est à supprimer à la main.
