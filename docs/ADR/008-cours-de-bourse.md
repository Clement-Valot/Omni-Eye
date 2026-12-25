# ADR 008 : cours de bourse

## Contexte

Suivre les actions d'un PEA et d'un compte-titres (cours, plus-value, valeur sur
trois ans), sans rien payer. Il faut Paris et New York, et l'historique.

## Décision

Yahoo Finance, point d'accès `v8/finance/chart`, une requête hebdomadaire de trois
ans par valeur. Elle donne à la fois l'historique et le dernier cours.

- Cours redemandés au plus toutes les 5 minutes, et seulement page ouverte. Paris
  y est différé d'environ 15 minutes.
- Seuls les symboles sont envoyés, jamais les quantités ni l'identité.
- Valeurs étrangères converties en euros au taux de la même semaine.
- Les positions viennent d'un tableau Excel lu dans le navigateur, ou de la saisie.

Alternatives écartées : Twelve Data (Paris réservé aux offres payantes), Alpha
Vantage (25 appels par jour, clôture seulement, historique complet payant).

## Dette assumée

- **Accès non officiel** : Yahoo peut le couper, le limiter ou en changer le format,
  et n'autorise pas formellement la lecture automatique. Le dernier cours connu
  reste alors affiché. Repli possible : Alpha Vantage, une clôture par jour.
- Positions et cours rangés dans `integrations.state` (`portfolio`,
  `portfolio_quotes`), pour éviter une migration.
- La courbe applique les quantités d'aujourd'hui à tout le passé : le tableau ne
  donne pas les dates d'achat. Dividendes, frais et effet de change à l'achat ignorés.
- Un titre arrivé en bourse il y a moins de trois ans raccourcit la courbe.
