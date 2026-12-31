# ADR 011 : onglets et centre de notifications

Date : 2026-12-31

## Décisions

- **Onglets** (`components/ui/Tabs.tsx`) sur toutes les pages de domaine. L'onglet ouvert est dans l'adresse (`?onglet=`) : un lien peut y mener. Les alertes et le bouton d'ajout restent au-dessus.
- **Liste calculée dans la page** (`utils/notifications.ts`), à partir des mêmes requêtes que chaque domaine : une tâche cochée disparaît aussitôt, sans table à tenir à jour. Contrepartie : une dizaine de requêtes à l'ouverture de l'app, quelle que soit la page, partagées ensuite par le cache.
- **Tâche** : reste jusqu'à ce qu'elle soit faite sur sa page. **Information** : disparaît une fois ouverte ou marquée comme lue.
- **Lectures** communes à tous les appareils dans `integrations.state` (provider `notification_reads`). L'identifiant d'une panne contient la dernière synchronisation réussie : une nouvelle panne redevient non lue.
- **Chiffre du menu** : tâches seulement. La liste de courses compte pour une tâche ; les séances à venir et les achats d'ameublement ne comptent pas.

## Limite

Le chiffre sur l'icône de l'app et le rappel push du matin ne portent toujours que sur le ménage (ADR 009) : les élargir demande de calculer la liste côté serveur.
