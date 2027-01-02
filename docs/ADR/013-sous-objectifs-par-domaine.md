# ADR 013 : sous-objectifs par domaine et Business et Projets

Date : 2027-01-02

## Décisions

- **Un pilier, un domaine** : enregistré sur la case du pilier, déduit de son texte tant qu'il n'est pas choisi. Les sous-objectifs du pilier s'affichent et se cochent en haut de la page de ce domaine, et la grille prend sa couleur. Routine hachurée, action unique unie.
- **Routine** : sa fréquence est sur la case (« 2 fois tous les 3 mois »). Progression = réalisations de l'année civile / nombre attendu sur l'année complète (365, 52, 12…), plafonnée à 100 %. Une routine n'est plus liée à une tâche. Sans fréquence enregistrée, celle que dit le texte est utilisée, sinon l'app la demande.
- **Action unique** : tâches finies / tâches liées ; sans tâche, une simple case à cocher. Seules des tâches à faire une fois se relient, prises dans le domaine du pilier.
- **Journal** (`/api/journal`, provider `task_journal`) : une ligne par réalisation de routine ou par commentaire, même forme. Effacé avec la tâche ou la case.
- **Business et Projets** (`/api/business`, provider `business_notes`) : idées et projets par avancement, fiches de l'organisation par thème. Le domaine n'entre pas dans l'enum `Domain` de la base : il n'a pas d'entrées datées, donc pas de migration. En ajouter plus tard en demandera une.
- **À faire** : une routine compte dans les notifications tant que la période en cours (jour, semaine depuis lundi, mois, année) n'est pas remplie.

## Limites

- Un score annuel reste bas et rouge une bonne partie de l'année, même sans rien manquer : il mesure le chemin parcouru, pas la régularité. Une routine commencée en cours d'année ne peut pas atteindre 100 %.
- Le journal est relu et réécrit en un seul bloc. Quelques routines quotidiennes donnent environ 2 000 lignes par an : au-delà de deux ou trois ans, le passer dans une table (migration).
- Les tâches d'Ameublement et de Gauthiériche se terminent sur leur onglet et gardent leurs propres champs de commentaire.
