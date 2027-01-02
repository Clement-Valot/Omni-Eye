# ADR 012 : grille Harada sur le Dashboard

Date : 2027-01-02

Remplace la page Objectifs (ADR 003). L'adresse `/goals` mène au Dashboard.

Le score, les liens des routines et l'affichage des actions par domaine sont remplacés par l'[ADR 013](013-sous-objectifs-par-domaine.md).

## Décisions

- **Grille 9 × 9, 73 contenus** : un objectif, 8 piliers, 64 actions. Chaque pilier apparaît deux fois (autour de l'objectif et au centre de son bloc), pour un seul texte enregistré.
- **Stockage** dans `integrations.state` (providers `harada_grid` et `domain_tasks`), comme les autres listes : pas de migration. Une écriture ne touche qu'une case, deux appareils ne s'écrasent donc pas.
- **Liens** : une case garde la source, l'identifiant et le nom de la tâche, jamais son état. L'état est lu dans les mêmes requêtes que les pages de domaine : cocher une tâche fait avancer la grille aussitôt.
- **Actions par domaine** (`/api/domain-tasks`) : plusieurs domaines n'avaient aucune liste à relier. Une action créée depuis la grille s'affiche à cocher en haut de la page de son domaine, et compte dans les notifications.
- **Score** : une action unique vaut 0 ou 100 %. Une routine vaut 100 % tant qu'elle est faite à temps, puis baisse jusqu'à 0 après une période entière de retard. Une case vaut la moyenne de ses tâches, un pilier celle de ses cases remplies, l'objectif celle de ses piliers mesurables. Les cases vides ne comptent pas.
- **Fenêtre zoomable sans bibliothèque** (`hooks/usePanZoom.ts`, `utils/viewport.ts`) : environ 150 lignes, contre une dépendance à suivre. Le plan a les mêmes dimensions sur tous les appareils ; quand il est entier à l'écran, le doigt et la molette font défiler la page.

## Limites

- L'API `/api/goals` et sa table restent, car deux agents les lisent encore ; plus rien ne les remplit.
- Le calcul se fait dans la page : ni les agents ni le rappel push du matin ne connaissent la grille.
