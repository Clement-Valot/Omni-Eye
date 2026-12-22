# ADR 006 — Connecteurs vers des applications externes

Date : 2026-12-22 · Statut : proposé (005 est réservé par la PR 12)

## Contexte

Une trentaine d'applications à relier, avec des accès très inégaux : quelques
API à clé personnelle, des API OAuth, des exports manuels, et beaucoup
d'applications sans aucun accès pour un particulier.

## Décision

1. **Un contrat unique** (`backend/src/integrations/types.ts`) : un connecteur
   reçoit des identifiants et une fenêtre de dates, rend des entrées. Il ne
   connaît ni la base ni le chiffrement. Ajouter une source = un fichier, une
   ligne dans `registry.ts`, une fiche dans `integrationCatalog.ts`, sans
   migration (`provider` est une chaîne, pas un enum).
2. **Les données vont dans `entries`**, pas dans des tables par source : pages,
   courbes et objectifs fonctionnent sans code en plus. `source` +
   `external_id` portent une contrainte d'unicité : resynchroniser met à jour,
   ne duplique jamais.
3. **Les corrections manuelles survivent.** La source ne réécrit que ses
   mesures ; nom, intensité, énergie et notes ne sont posés qu'à la création.
4. **Identifiants chiffrés par l'application** (AES-256-GCM, clé dans un secret
   du Worker, contexte utilisateur + application authentifié). La table
   `integrations` n'est accessible ni à `anon` ni à `authenticated`.
   Alternative écartée : Supabase Vault, dont la clé vit à côté des données.
5. **Cron quotidien dans le même Worker** (02:00 UTC). Une connexion en erreur
   reste synchronisable et est retentée chaque jour.
6. **Garmin plutôt que Strava** : API personnelle à clé, avec le sommeil en
   plus ; l'API Strava exige un abonnement depuis juin 2026.

## Dette assumée

- Une entrée importée puis supprimée revient si elle est dans la fenêtre relue
  (7 jours avant la dernière synchro).
- Steam ne donne que des cumuls : les jours sans synchro sont regroupés sur le
  jour de la synchro suivante.
- Une nuit saisie à la main et importée le même jour donne deux entrées.
- Synchro séquentielle : à découper (Queues) au-delà d'une dizaine de sources.
- Pas encore d'OAuth : à ajouter avec la première source qui l'exige.
