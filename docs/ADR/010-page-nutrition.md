# ADR 010 : page Nutrition et onglets

Date : 2026-12-29

## Décisions

- **Onglets** (`components/ui/Tabs.tsx`) : une section affichée à la fois, l'onglet ouvert dans l'adresse (`?onglet=`). Essayés sur Nutrition, à étendre aux autres pages une fois le rendu validé.
- **Stockage** dans `integrations.state`, comme l'ADR 009 : providers `nutrition_aliments`, `nutrition_recettes`, `nutrition_repas`, `nutrition_courses` et `nutrition_profil`. Pas de migration, mais tout est lu et envoyé d'un bloc : à passer en tables si l'historique dépasse quelques milliers de repas.
- **Apports, besoins et coûts calculés par Omni Eye** (`lib/nutrition.ts`), jamais par l'agent. Il publie des aliments, des recettes et un menu ; le connecteur lui rend les totaux par jour pour qu'il corrige.
- **Quantités crues ou sèches**, valeurs pour 100 g. Un plat hors catalogue se note avec une estimation facultative ; sans calories, il n'entre pas dans les moyennes.
- **Historique** : un repas du menu dont le jour est passé est considéré comme mangé, et reste modifiable. Une recette de batch cooking compte une fois par semaine, une autre une fois par jour. L'agent n'écrit ni dans le passé ni sur un repas choisi par l'utilisateur.
- **Besoins** : dépense moyenne de la montre sur 28 jours (jours d'au moins 1 200 kcal), sinon Mifflin-St Jeor avec un facteur 1,55. Objectif : -15 %, stable ou +10 %. Protéines 2, 1,6 ou 1,8 g/kg, lipides 30 % des calories. Vitamines et minéraux : références de l'Anses pour un adulte. L'agent reçoit les besoins, pas le poids.
- **Courses** déduites du menu à venir, semaine par semaine. Seuls les ajouts et les quantités cochées sont stockés : si le menu change après coup, l'article revient quand la quantité prise ne suffit plus.
- **Prix** : moyennes saisies au kilo dans la base d'aliments, au prorata. Aucune enseigne n'offre de prix par une API gratuite.
- **Scan** : décodeur `@zxing/library` chargé à la demande (Safari n'a pas `BarcodeDetector`), produit lu dans Open Food Facts par le Worker. La note reprend les poids publiés par Yuka (60 % Nutri-Score, 30 % additifs, 10 % bio, 49 au plus avec un additif à risque élevé), mais ses tables ne sont pas publiques : le barème et la liste d'additifs de `integrations/openFoodFacts.ts` sont les nôtres.
- **Photos** relayées par l'API, comme les aperçus de favoris : la CSP reste fermée. Sans photo, un dessin est composé à partir des ingrédients (`utils/dish.ts`). Wikimedia refuse les robots sans adresse de contact : ses images ne passent pas par le relais.
- **GTK** (Good To Know) : fiche mémo en lecture seule, sans donnée stockée. Textes dans `components/domain/nutrition/gtkContent.ts` ; la répartition des calories suit les besoins calculés (`macroShares`).

## Dette assumée

- Les valeurs de départ sont des moyennes usuelles saisies à la main, pas un import de la table Ciqual.
- Les limites d'Open Food Facts (15 lectures par minute et par adresse) s'appliquent à l'adresse partagée du Worker.
- Les anciennes entrées `NUTRITION` (repas, verres d'eau) n'ont plus d'écran de saisie ; le tableau de bord sait encore les afficher.
