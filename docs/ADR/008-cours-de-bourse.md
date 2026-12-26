# ADR 008 : cours de bourse

## Contexte

Suivre les actions d'un PEA et d'un compte-titres (cours, plus-value, valeur sur
trois ans), sans rien payer. Il faut Paris et New York, et l'historique.

## Décision

Yahoo Finance, point d'accès `v8/finance/chart`, une requête hebdomadaire de dix
ans par valeur. Elle donne le dernier cours, la courbe de trois ans, les clôtures
annuelles et les dividendes (`events=div`).

- Cours redemandés au plus toutes les 5 minutes, et seulement page ouverte. Paris
  y est différé d'environ 15 minutes.
- Seuls les symboles sont envoyés, jamais les quantités ni l'identité.
- Valeurs étrangères converties en euros au taux de la même semaine.
- Les positions viennent d'un tableau Excel lu dans le navigateur, ou de la saisie.

- **Rendement par année** : taux de rendement interne de l'année (valeur au 1er
  janvier ou prix d'achat, dividendes, valeur finale), non annualisé pour l'année en
  cours. Le taux moyen depuis les achats n'apparaît que si chaque ligne a sa date
  d'achat, facultative ; sinon la ligne est supposée détenue depuis trois ans, ce
  que la page dit.
- **Fréquence des dividendes** déduite des derniers écarts entre versements.
- **Seuils de vente** publiés par Gauthiériche (`gauthieriche_publier_seuils`) avec
  justification et sources obligatoires. Outil séparé : la publication principale
  remplace tout. Aucun ordre n'est passé et rien ne prévient hors de la page.

Alternatives écartées : Twelve Data (Paris réservé aux offres payantes), Alpha
Vantage (25 appels par jour, clôture seulement, historique complet payant).

## Placements sans connexion

SCPI, PER et assurance vie n'ont pas d'accès gratuit : l'utilisateur saisit un relevé
par mois (valeur, total versé depuis l'ouverture, dividendes reçus pour la SCPI).

- Le total versé sert à ne pas compter un versement comme un gain. Facultatif, il
  est repris du relevé précédent ; un versement est daté du relevé où il apparaît.
- Rappel sur la page Finance un mois après le dernier relevé.
- Rangés dans `integrations.state` (`investments`), hors de la courbe du patrimoine.

## Dette assumée

- **Accès non officiel** : Yahoo peut le couper, le limiter ou en changer le format,
  et n'autorise pas formellement la lecture automatique. Le dernier cours connu
  reste alors affiché. Repli possible : Alpha Vantage, une clôture par jour.
- Positions, cours et seuils rangés dans `integrations.state` (`portfolio`,
  `portfolio_quotes`, `portfolio_thresholds`), pour éviter une migration.
- La courbe applique les quantités d'aujourd'hui à tout le passé, sans dividendes. Frais,
  impôts et ventes passées ignorés partout.
- Clôtures annuelles à la semaine près ; un dividende exceptionnel gonfle le rendement
  affiché pendant un an.
- Un titre arrivé en bourse il y a moins de trois ans raccourcit la courbe.
