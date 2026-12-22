# ADR 006 — Connecteurs vers des applications externes

Date : 2026-12-22 · Statut : accepté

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
5. **Crons quotidiens dans le même Worker** : 02:00 UTC, et 07:41 UTC pour
   Garmin et Linky, dont les données de la nuit arrivent le matin. Une connexion en erreur
   reste synchronisable et est retentée chaque jour.
6. **Garmin plutôt que Strava** : API personnelle à clé, avec le sommeil en
   plus ; l'API Strava exige un abonnement depuis juin 2026.
7. **Apple Health par envoi, pas par relecture.** Apple n'a pas d'API web : un
   raccourci iOS poste poids et masse grasse sur
   `POST /api/integrations/apple_health/ingest`, avec un jeton dédié. Ce jeton
   ne permet que d'écrire des mesures ; seule son empreinte SHA-256 est
   stockée, et refaire le réglage le révoque. FitGo arrive par ce canal.
   Alternative écartée : Health Auto Export, plus fiable mais payante.
8. **Garmin fournit tout le reste** : pas, body battery, sommeil, fréquence
   cardiaque, calories, stress, minutes intensives et séances. Aucune
   action de Raccourcis trouvée pour lire les séances. Une journée Garmin = une entrée Santé ;
   la journée en cours est écartée tant qu'elle n'est pas finie.
9. **Linky par Conso API** (conso.boris.sh), gratuit et open source : Enedis
   n'ouvre ses API qu'aux entreprises. Le jeton passe par ce tiers, qui dit ne
   rien stocker ; l'accord se révoque dans le compte Enedis. Une synchro à moins
   de 6 h de la précédente ne rappelle pas le service.
   Alternative écartée : MyElectricalData, plus lent. Siemens Home Connect est
   écarté : son contrat développeur exclut les consommateurs.
10. **Les mesures de santé et d'électricité importées ne comptent pas dans la série de jours** :
   des pas arrivent chaque jour, la série serait automatique.
11. **Google Agenda par son adresse iCal secrète** : gratuit, en lecture seule,
    sans OAuth (une application OAuth en mode test perd son accès tous les
    7 jours). Un rendez-vous à venir n'est pas une activité faite : rien ne va
    dans `entries`, les 14 prochains jours vivent dans le curseur, relu après
    30 minutes à l'ouverture du Dashboard.

## Dette assumée

- Une entrée importée puis supprimée revient si elle est dans la fenêtre relue
  (7 jours avant la dernière synchro).
- Steam ne donne que des cumuls : les jours sans synchro sont regroupés sur le
  jour de la synchro suivante.
- Une nuit saisie à la main et importée le même jour donne deux entrées.
- Synchro séquentielle : à découper (Queues) au-delà d'une dizaine de sources.
- Pas encore d'OAuth : à ajouter avec la première source qui l'exige.
- Santé est illisible quand l'iPhone est verrouillé : l'envoi dépend d'un
  déclencheur téléphone en main (fermeture de FitGo). Chaque envoi relit
  7 jours, un trou plus long est perdu.
- Conso API bloque par adresse IP, et un Worker partage la sienne : un abus
  venu d'ailleurs peut couper Linky. L'erreur est alors affichée telle quelle.
- Agenda : les dates ajoutées une à une à une récurrence (RDATE) sont ignorées,
  et une invitation refusée s'affiche si Google la laisse dans l'export.
- Poids attendu en kilogrammes : une autre unité n'est pas détectée.
