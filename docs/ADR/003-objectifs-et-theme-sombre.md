# ADR 003 — Objectifs (Goals) et thème sombre

Date : 2026-12-21 · Statut : accepté

> La page Objectifs et la saisie manuelle de la progression sont remplacées par la grille Harada ([ADR 012](012-grille-harada.md)). Le thème sombre reste valable.

## 1. Progression des objectifs : saisie manuelle

**Décision.** `currentValue` est saisi à la main (`PATCH /api/goals/:id`). Il n'est pas calculé à partir des entrées.

**Alternatives écartées.**
- *Calcul automatique depuis `entries`*, par exemple la somme de `metrics.distanceKm` des entrées Sport depuis la création. Pour cela, il faut lier un objectif à une clé de métrique, une agrégation et une fenêtre de temps : migration et formulaire bien plus riche. Or les `metrics` ne sont pas encore validées par domaine (dette Zod, ADR 001). Un calcul fondé sur une clé JSON libre serait fragile.

**Conséquence.** On peut y revenir sans casser la compatibilité : ajouter des colonnes nullables `metricKey` et `aggregation`, et calculer quand elles sont présentes.

## 2. Série de jours (streak) : calcul serveur, date du client

`GET /api/stats/streak?today=YYYY-MM-DD` compte les jours consécutifs avec au moins une entrée, tous domaines confondus. La fenêtre est plafonnée à 366 jours.

- `today` vient du client. Les entrées stockent des dates calendaires locales (colonne `DATE`), et le Worker, en UTC, ne connaît pas le fuseau de l'utilisateur.
- Une journée en cours sans entrée ne casse pas la série : le décompte repart de la veille.

## 3. Thème sombre : palette remappée par variables CSS

**Décision.** Les teintes Tailwind utilisées (gray, brand, red, amber, emerald, blue, indigo, orange, rose) pointent vers des variables `--c-<teinte>-<nuance>`. La classe `.dark` sur `<html>` réassigne ces variables. `bg-white` est remplacé par le jeton `bg-surface`.

**Alternatives écartées.**
- *Variantes `dark:` partout* : environ 250 classes de couleur à doubler dans tous les composants, avec un risque d'oubli à chaque nouvel écran.
- *Jetons sémantiques purs* (`text-fg`, `bg-muted`…) : c'est la cible propre, mais elle impose une réécriture de toutes les classes existantes.

**Contre-partie.** `gray-900` signifie désormais « texte principal » et non plus « gris très foncé ». Une couleur qui ne doit pas s'inverser, par exemple une future série Recharts, doit passer par `dark:` ou par une valeur fixe.

**Préférence.** Trois choix : clair, sombre ou système. Elle est persistée en localStorage (`omni-eye-theme`) et appliquée par un script inline dans `index.html` avant le premier rendu, pour éviter un flash clair. Elle est propre à l'appareil et n'est pas synchronisée entre appareils.
