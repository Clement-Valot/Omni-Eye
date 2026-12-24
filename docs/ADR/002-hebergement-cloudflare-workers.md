# ADR 002 — Hébergement sur Cloudflare Workers (remplace Netlify + Railway)

**Date** : 2026-12-20
**Statut** : Accepté — remplace la ligne « Hébergement » de l'ADR 001

## Contexte

Front sur Netlify, API Express sur Railway, BDD + Auth sur Supabase. Trois
plateformes, deux origines (CORS, deux jeux de variables d'environnement), un
domaine `omnieye.com` géré sur Cloudflare.

## Décision

Un seul Worker Cloudflare (`omni-eye`) sert toute l'application :

- **Front** : `frontend/dist` en assets statiques, mode SPA
  (`not_found_handling: single-page-application`).
- **API** : l'app Express existante, branchée via `httpServerHandler`
  (`cloudflare:node`), sur `/api/*` (`run_worker_first`).
- **BDD** : Supabase Postgres via **Hyperdrive** (pool de connexions géré par
  Cloudflare) + Prisma 7 (`@prisma/adapter-pg`, client sans moteur Rust).
- **Auth** : inchangée (Supabase Auth, vérification JWKS dans le Worker).

| Option | Écartée parce que |
|---|---|
| Réécrire l'API en Hono | Natif Workers et plus léger, mais réécriture des routes/middlewares sans gain fonctionnel pour ce sprint. Reste l'option si Express pose problème. |
| Cloudflare Pages (front) + Worker (API) | Deux déploiements, deux origines. Cloudflare pousse les assets statiques des Workers comme cible unique. |
| Garder Prisma 5 | Le moteur Rust natif ne tourne pas sur workerd ; Prisma 7 + driver adapter oui. |
| Pooler Supabase (Supavisor) au lieu d'Hyperdrive | Fonctionne, mais Hyperdrive pool au plus près du Worker et est la voie documentée. |

## Conséquences

- **Cache Hyperdrive désactivé** (2026-12-24) : actif par défaut (60 s + 15 s),
  il n'est pas invalidé par les écritures et la page relisait l'ancienne liste.
  Réglage porté par la configuration Hyperdrive, pas par le dépôt ; si elle est
  recréée : `wrangler hyperdrive update <id> --caching-disabled`.
- **Même origine** : plus de CORS, plus de `VITE_API_URL`, redirection du
  callback Enable Banking en relatif. `APP_URL` remplace `FRONTEND_URL` et
  `BACKEND_URL`.
- **Un client Prisma par requête** (AsyncLocalStorage, `lib/prisma.ts`) :
  Workers interdit de réutiliser un socket entre requêtes. Les services
  appellent `db()` au lieu d'importer un singleton.
- **Express 5** : Express 4 ne démarre pas sur workerd (iconv-lite /
  body-parser). Effets : `req.query` non assignable (géré dans
  `middleware/validate.ts`), `req.params` typé `string | string[]`
  (`routeParam()`).
- **Migrations** : toujours `prisma migrate deploy`, lancées en local (CLI
  Prisma + `DIRECT_URL`), pas par le build Cloudflare.
- **Dette** : `httpServerHandler` est une couche de compatibilité ; un
  comportement Node non supporté par workerd se verra au runtime, pas au build.
  Le test de fumée local (`npm run dev`) couvre les routes actuelles.
