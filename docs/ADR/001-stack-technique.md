# ADR 001 — Stack technique

**Date** : 2026-05-10  
**Statut** : Accepté

## Contexte

Projet de suivi de vie personnel, multi-domaines, accessible web + mobile.

## Décisions et rationale

| Composant | Choix | Alternative écartée | Raison |
|---|---|---|---|
| Frontend | React 18 + Vite + TS strict | Next.js | Pas de SSR nécessaire, Vite pour DX |
| Styling | TailwindCSS | CSS Modules | Rapidité de prototypage, mobile-first trivial |
| State auth | Zustand | Redux Toolkit | Zero boilerplate, TS natif |
| Fetching | TanStack Query v5 | SWR | Cache par clé, invalidation manuelle, optimistic updates |
| Charts | Recharts | Chart.js | Composants React natifs, declaratif |
| Backend | Express + TS | Fastify / tRPC | Simplicité, écosystème large |
| ORM | Prisma | Drizzle | Migrations versionnées, type inference parfaite |
| BDD | PostgreSQL 15 via Supabase | PlanetScale | JSON natif, RLS intégré |
| Auth | Supabase Auth (JWT HS256) | Custom JWT | Pas de custom auth pour MVP |
| Hébergement | Vercel (front) + Railway (back) | Render | Free tiers généreux, DX optimale |

## Schéma BDD : `entries` avec `metrics: Json`

**Avantages** : nouveau domaine = zéro migration, flexibilité totale des métriques.  
**Contre-parties** : validation 100% applicative (Zod), pas de requêtes SQL sur les métriques, pas de FK sur les champs JSON.

## Conséquences

- Zod est la source de vérité pour la validation des métriques par domaine.
- Row Level Security Supabase : policy `user_id = auth.uid()` sur `entries` et `goals`.
- Pas de logique métier dans les composants React — tout dans les hooks TanStack Query.
