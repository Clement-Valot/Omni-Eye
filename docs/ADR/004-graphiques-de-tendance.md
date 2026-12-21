# ADR 004 — Graphiques de tendance et endpoint d'agrégation

Date : 2026-12-21 · Statut : accepté

## Contexte

Les pages de domaine n'affichaient que des listes. Les compteurs annuels
(page Développement) étaient calculés côté client sur au plus 500 entrées
rapatriées : faux au-delà, et coûteux en transfert.

## Décision

1. **Agrégation en SQL, générique sur les clés du JSON.**
   `GET /api/stats/trends?domain&from&to&bucket=day|week|month` renvoie une
   période par point (sans trou, `generate_series`), avec `count` et, pour
   chaque métrique numérique du JSON, `{sum, avg, n}` (booléens comptés 0/1).
   Un nouveau domaine a ses courbes sans code back. Sans `domain` : `count`
   seul (additionner des minutes et des pages n'a pas de sens).
   Garde-fou : 400 périodes maximum par requête (422 au-delà).
2. **Patrimoine dédié.** `GET /api/stats/balances` : à la fin de chaque
   période, dernier solde connu de chaque compte (report des relevés
   antérieurs), sommé par devise. Un graphique par devise, jamais deux
   devises sur un même axe (pas de conversion de change).
3. **Front.** Recharts (déjà dans la stack), un graphique = une série, une
   couleur validée en clair et en sombre (contraste ≥ 3:1), appliquée en CSS
   (`.trend-chart`) pour suivre le thème. Barres pour les cumuls, courbes
   pour les moyennes. Un sélecteur de plage par page (30 jours / 12
   semaines / 12 mois), une vue tableau par graphique (accessibilité).
   Clé TanStack Query préfixée `entries` : toute saisie rafraîchit les courbes.

## Alternatives écartées

- Agréger côté client à partir de `/api/entries` : plafond de pagination,
  transfert proportionnel à l'historique.
- Vue matérialisée / table de rollups : prématuré au volume d'un usage perso ;
  à reconsidérer si les requêtes dépassent ~100 ms.

## Conséquences / dette assumée

- Les périodes suivent le calendrier de la base (colonne DATE) ; le client
  fournit `from`/`to` locaux, pas de fuseau côté serveur.
- Un compte clôturé garde son dernier solde indéfiniment dans le patrimoine
  (pas d'entité Account pour le marquer fermé).
- Recharts ajoute ~110 kB gzip au bundle unique : découpage par route
  (`React.lazy`) à prévoir (nice-to-have).
