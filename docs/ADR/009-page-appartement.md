# ADR 009 : page Appartement, tâches et notifications

Date : 2026-12-26

## Décisions

- **Tâches ménagères** dans `integrations.state` (provider `chores`), une entrée par tâche : nom, fréquence, dernière réalisation. L'échéance est calculée, jamais stockée. Même dette que l'ADR 008 : une vraie table demandera une migration.
- **Travaux et décoration** dans `integrations.state` (provider `apartment_todos`), modifiés dans Omni Eye. La liste Notion d'origine est reprise une seule fois, sans connecteur : la page sera supprimée. Un niveau de moins qu'à l'origine, pièce puis élément. Ce qui s'achète va dans Ameublement.
- **Ameublement** (meubles, équipement, décoration) dans `integrations.state` (provider `apartment_furnishings`) : achetés ou à acheter, prix et date. Repris une fois d'un tableur ; sans lien avec les opérations bancaires. La courbe compte les achats sans date dès son départ, pour finir au total.
- **Fiche et achat** dans `integrations.state` (provider `apartment_sheet`) : le bien, accès, contacts, et les événements datés de l'achat rangés dans six étapes. Le processus générique est dans le code (`utils/purchase.ts`) ; tout ce qui est personnel reste en base.
- **Écritures** de ces listes par `services/keyedState.ts` : fusion jsonb faite par la base.
- **Dépenses** : opérations de catégorie « Logement ». Fixes = repérées comme mensuelles (`lib/recurring.ts`), variables = le reste. Les jours où il manque le relevé d'une banque, les achats d'Ameublement complètent les charges variables, sauf si une dépense « Logement » du même jour les couvre déjà. Ailleurs, ils ne s'additionnent jamais.
- **Notifications** par Web Push standard (RFC 8291 et 8292) en WebCrypto, sans service tiers ni bibliothèque. La clé VAPID est créée au premier usage et chiffrée avec `INTEGRATIONS_ENCRYPTION_KEY` : changer ce secret oblige à réactiver les rappels sur chaque appareil. Le Worker n'écrit qu'aux services de notification des navigateurs.

## Fonctionnement des rappels

Le cron de 07:41 UTC envoie une notification qui regroupe les tâches devenues dues. Le chiffre sur l'icône compte toutes les tâches dues ; il est posé par la notification, puis mis à jour à l'ouverture de l'app. Chaque échéance n'est notifiée qu'une fois ; la tâche reste affichée jusqu'à ce qu'elle soit cochée. Sur iPhone, il faut iOS 16.4 et l'app ajoutée à l'écran d'accueil.
