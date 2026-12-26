# ADR 009 : page Appartement, tâches et notifications

Date : 2026-12-26

## Décisions

- **Tâches ménagères** dans `integrations.state` (provider `chores`), une entrée par tâche : nom, fréquence, dernière réalisation. L'échéance est calculée, jamais stockée. Même dette que l'ADR 008 : une vraie table demandera une migration.
- **Travaux et achats** lus en direct dans une page Notion par un jeton en lecture seule. Rien n'est copié : une seule liste à tenir. Contrepartie : cocher se fait dans Notion, et la liste manque si Notion ne répond pas.
- **Dépenses** : opérations de catégorie « Logement ». Fixes = repérées comme mensuelles (`lib/recurring.ts`), variables = le reste. Aucun calcul propre à la page.
- **Notifications** par Web Push standard (RFC 8291 et 8292) en WebCrypto, sans service tiers ni bibliothèque. La clé VAPID est créée au premier usage et chiffrée avec `INTEGRATIONS_ENCRYPTION_KEY` : changer ce secret oblige à réactiver les rappels sur chaque appareil. Le Worker n'écrit qu'aux services de notification des navigateurs.

## Fonctionnement des rappels

Le cron de 07:41 UTC envoie une notification qui regroupe les tâches devenues dues. Chaque échéance n'est notifiée qu'une fois ; la tâche reste affichée jusqu'à ce qu'elle soit cochée. Sur iPhone, il faut iOS 16.4 et l'app ajoutée à l'écran d'accueil.
