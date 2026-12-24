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
5. **Crons dans le même Worker** : 02:00 UTC, 07:41 UTC pour Garmin, dont les
   données de la nuit arrivent le matin, et Smart Life, et toutes les 30 minutes
   pour Home Connect. Une connexion en erreur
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
9. **Linky par Conso API et un raccourci iOS.** Enedis n'ouvre ses API qu'aux
   entreprises ; Conso API (conso.boris.sh), gratuit et open source, sert
   d'intermédiaire. Il bloque l'adresse IP partagée des Workers (constaté en
   production) : l'iPhone lit le relevé et le transmet tel quel, par le même
   canal qu'Apple Health. Le jeton Conso API ne passe pas par Omni Eye.
   Alternative écartée : MyElectricalData, plus lent.
10. **Les mesures de santé et d'électricité importées ne comptent pas dans la série de jours** :
   des pas arrivent chaque jour, la série serait automatique.
11. **Google Agenda par son adresse iCal secrète** : gratuit, en lecture seule,
    sans OAuth (une application OAuth en mode test perd son accès tous les
    7 jours). Un rendez-vous prévu n'est pas une activité faite : rien ne va
    dans `entries`. Le Worker relaie l'export complet, le navigateur l'analyse
    et déroule les répétitions de la période affichée : tout l'historique est
    consultable sans copie en base ni calcul dans le Worker. En contrepartie,
    l'agenda est retéléchargé en entier (au plus toutes les 5 minutes) et
    n'est pas lisible quand Google est en panne.
12. **YouTube, Discord, Amazon et LinkedIn par fichier exporté.** Les API
    automatiques exigent un audit, coupent l'accès tous les 7 jours ou
    interdisent les comptes personnels. L'export est lu dans le navigateur,
    qui n'envoie que des totaux par jour (YouTube, Discord, LinkedIn) ou
    des commandes (Amazon) à `POST /api/integrations/:provider/import`, par
    lots de 500. Titres, messages et adresses ne quittent pas l'appareil.
    Réimporter ne duplique rien ; annuler un import supprime ses entrées, car
    le fichier permet de le refaire. Ces sources ne comptent pas dans la série.
13. **Lave-vaisselle Siemens par l'API Home Connect.** Écartée au départ, son
    contrat développeur visant les professionnels ; l'accès prévu par le Data Act
    est gratuit et ouvert aux particuliers. OAuth par « device flow » : aucune
    adresse de retour à enregistrer, l'accès se valide sur leur site. Portée
    limitée à la consultation. Les jetons renouvelés sont enregistrés dès leur
    réception (`saveCredentials`), avant toute lecture. L'API ne donne que
    l'état présent : les cycles sont déduits de lectures successives.
14. **Thermomètre Smart Life par le cloud de Tuya**, avec les clés d'un projet
    développeur gratuit. Une entrée par journée finie : moyenne, extrêmes,
    humidité. Le journal est lu une seule fois par jour, pour ménager le quota.
    Température et cycles ne comptent pas dans la série.
15. **TV Time par sa sauvegarde JSON** (tv-time.org, sans API trouvée). Elle
    ne contient que des identifiants TMDB : le navigateur demande les titres
    français à Wikidata, gratuit et sans clé, plutôt qu'à TMDB, qui exige un
    compte. La bibliothèque complète va dans `integrations.state` ; seuls les
    visionnages datés deviennent des entrées. Un jour où plus de 15 titres sont
    cochés est une reprise d'historique : ses dates sont écartées, pour ne pas
    inventer une journée de 240 visionnages.
16. **Favoris Chrome par une extension privée.** Google n'a pas d'API web pour
    les favoris ni l'historique, et un fichier exporté serait à refaire à la main
    sans donner les visites. L'extension (`frontend/src/extension/`) est zippée
    dans le navigateur avec la clé d'envoi, et chargée en mode développeur : pas
    de Chrome Web Store, payant. Elle n'a accès qu'à Omni Eye et n'envoie que les
    visites des favoris, par jour. Un jour renvoyé remplace le précédent (le plus
    grand nombre l'emporte) : rien n'est compté deux fois. Tout est dans
    `integrations.state` : 100 jours en détail, le reste en total.
17. **Aperçus des sites relayés par le Worker** : image de partage de la page,
    sinon icône, sinon initiale. Aucun service de capture d'écran tiers ne reçoit
    les favoris, et la CSP n'autorise que `blob:` en plus. Réservé aux adresses
    enregistrées, mis en cache 30 jours par le navigateur.

## Dette assumée

- Une entrée importée puis supprimée revient si elle est dans la fenêtre relue
  (7 jours avant la dernière synchro).
- Steam ne donne que des cumuls : les jours sans synchro sont regroupés sur le
  jour de la synchro suivante.
- Une nuit saisie à la main et importée le même jour donne deux entrées.
- Synchro séquentielle : à découper (Queues) au-delà d'une dizaine de sources.
- Smart Life : l'essai gratuit d'IoT Core expire et se prolonge à la main ; la
  connexion passe alors en erreur avec la marche à suivre. La moyenne porte sur
  les relevés envoyés, sans pondération par leur durée.
- TV Time : seul le dernier épisode vu de chaque série est exporté ; les autres
  ne sont pas comptés. Un titre absent de Wikidata s'affiche avec son numéro TMDB.
- Favoris : l'historique de Chrome ne remonte qu'à 90 jours ; le total commence
  là. Un site qui bloque les robots, ou demande une connexion, n'a pas d'image.
  Une mise à jour de l'extension se réinstalle à la main.
- Home Connect : ni eau ni électricité. Un cycle de moins de 30 minutes dont
  l'appareil s'éteint aussitôt n'est pas vu.
- Santé est illisible quand l'iPhone est verrouillé : l'envoi dépend d'un
  déclencheur téléphone en main (fermeture de FitGo). Chaque envoi relit
  7 jours, un trou plus long est perdu.
- Linky dépend d'une automatisation de l'iPhone ; chaque envoi relit 7 jours.
- Agenda : une invitation refusée s'affiche si Google la laisse dans l'export,
  et les pièces jointes ne sont pas affichées.
- Poids attendu en kilogrammes : une autre unité n'est pas détectée.
- Imports de fichiers : formats établis sur de la documentation, pas sur de
  vrais exports. Historique YouTube en JSON seulement. Commandes Amazon en
  euros seulement, remboursements non déduits.
- Plage « Tout » des courbes : par mois, sur 25 ans au plus.
- Un jour coupé en début ou fin d'export YouTube a un total partiel, qui
  remplace le précédent à la réimportation.
