# ADR 005 — Sécurité des connexions : pas de reverse proxy supplémentaire

**Date** : 2026-12-22
**Statut** : Proposé

## Contexte

Demande : ajouter un reverse proxy Cloudflare. Or l'application est un Worker
(ADR 002) : TLS, protection DDoS et masquage d'origine sont déjà assurés par le
réseau Cloudflare, et il n'y a aucun serveur d'origine à placer derrière un
proxy. Pas de domaine propre, donc pas de zone : les règles WAF et de limitation
de débit du dashboard ne sont pas configurables.

## Décision

- **En-têtes** : CSP sans script inline, HSTS, anti-iframe. Deux emplacements,
  car Cloudflare n'applique pas `_headers` aux réponses du Worker :
  `frontend/public/_headers` (assets) et `middleware/securityHeaders.ts` (API,
  avec `Cache-Control: no-store`).
- **Limitation de débit** : binding `ratelimits` du Worker, 200 requêtes par
  minute et par IP sur `/api/*`, avant l'authentification.
- **Erreurs imprévues** : message générique en production, détail dans les logs.

| Option | Écartée parce que |
|---|---|
| Second Worker en proxy devant le premier | Même réseau, mêmes protections, un saut et un déploiement de plus. |
| Règles WAF du dashboard | Exigent une zone active, donc un domaine propre. |
| Durable Object pour un quota strict | Précision inutile pour un frein aux abus mono-utilisateur. |

## Conséquences

- Toute nouvelle origine externe (API, image, police) appelée par le navigateur
  doit être ajoutée à la CSP dans `_headers`. Le projet Supabase y est en dur.
- Le compteur est approximatif et propre à chaque datacenter Cloudflare.
- **Non couvert** : la connexion se fait du navigateur vers Supabase, sans passer
  par le Worker. Ni cette limite ni Cloudflare Access ne la filtrent. Tant que les
  rôles `anon` / `authenticated` ont des droits sur les tables, un compte volé
  peut aussi lire `entries` et `goals` par l'API REST de Supabase.
