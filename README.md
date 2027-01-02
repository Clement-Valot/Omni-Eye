# Omni Eye

Outil web personnel de suivi et de visualisation de mes activités quotidiennes — sport, santé, nutrition, développement personnel, lecture, loisirs, finance, appartement — avec un double objectif : suivre précisément mon évolution dans le temps, et construire une feuille de route pour m'améliorer en continu.

## Stack

- **Frontend** : React 18 + Vite + TypeScript (strict) + TailwindCSS + TanStack Query + Zustand
- **Backend** : Node.js 20 / Express + TypeScript
- **ORM** : Prisma
- **Base de données** : PostgreSQL 15 (Supabase)
- **Auth** : Supabase Auth (JWT)
- **Hébergement** : un Worker Cloudflare sert le front (assets statiques) et l'API Express (`/api/*`), BDD via Hyperdrive

Détail des choix et des trade-offs : [`docs/ADR/001-stack-technique.md`](docs/ADR/001-stack-technique.md), hébergement : [`docs/ADR/002-hebergement-cloudflare-workers.md`](docs/ADR/002-hebergement-cloudflare-workers.md)

## État d'avancement

- [x] Scaffolding frontend/backend, auth Supabase (login, routes protégées)
- [x] API CRUD `/api/entries`, isolée par utilisateur
- [x] Domaine pilote **Sport** (formulaire de saisie, historique, suppression) — sert de modèle pour les domaines suivants
- [x] Dashboard branché sur les vraies données (entrées du jour/semaine, activité récente)
- [ ] Domaines restants : Santé, Développement personnel, Lecture, Loisirs, Finance, Appartement
- [x] Objectifs : grille Harada sur le Dashboard, reliée aux tâches des domaines ([ADR 012](docs/ADR/012-grille-harada.md))
- [x] Domaine Business et Projets, sous-objectifs en haut de chaque page, routines mesurées sur l'année, commentaires sur les tâches ([ADR 013](docs/ADR/013-sous-objectifs-par-domaine.md))
- [x] Domaine Finance : synchronisation bancaire (Enable Banking), patrimoine et dépenses quotidiennes, budget par catégories mémorisées, revenus, dépenses récurrentes, commentaires par opération, cours, rendement annuel et dividendes des actions détenues, relevés mensuels de SCPI, PER et assurance vie
- [x] Page Connexions : Garmin (activité, récupération, sommeil, séances), GitHub, Steam et thermomètre Smart Life en synchro quotidienne ; cycles du lave-vaisselle Siemens ; Google Agenda complet en vues mois, semaine et jour ; poids Apple Health et FitGo, électricité Linky par raccourci iOS ; exports YouTube, Discord, Amazon, LinkedIn et TV Time par fichier ([ADR 006](docs/ADR/006-sources-externes.md))
- [x] Page Favoris : sites enregistrés dans Chrome, nombre de visites, recherche par mots-clés, dossiers et aperçus, par une extension privée
- [x] Agents IA dans Claude : Turabdos (Sport) publie les prochaines séances, cochées série par série puis archivées avec un commentaire, par un connecteur MCP ([ADR 007](docs/ADR/007-agents-ia.md))
- [x] Page Appartement : tâches ménagères à fréquence avec notification push, travaux et achats par pièce, dépenses fixes et variables ([ADR 009](docs/ADR/009-page-appartement.md))
- [x] Gauthiériche (Finance) : actions à cocher, plafonds de budget, projection et seuils de vente, publiés depuis Claude
- [x] Page Nutrition en onglets : catalogue de recettes (apports, coût, portions), menu comparé aux besoins et historique, liste de courses par rayon, base d'aliments et scan de codes-barres, fiche mémo GTK ; recettes et menu publiés depuis Claude ([ADR 010](docs/ADR/010-page-nutrition.md))
- [x] Onglets sur toutes les pages de domaine, centre de notifications (tâches et informations) et nombre de tâches par domaine dans le menu ([ADR 011](docs/ADR/011-onglets-et-notifications.md))
- [ ] Déploiement sur Cloudflare Workers (remplace Netlify + Railway)

## Prérequis

- Node.js 20+
- Un projet Supabase (Postgres + Auth)

## Installation

```bash
git clone https://github.com/Clement-Valot/Omni-Eye.git
cd Omni-Eye
```

### Backend (API + Worker)

```bash
cd backend
npm install
cp .env.example .env            # DIRECT_URL + connexion locale Hyperdrive
cp .dev.vars.example .dev.vars  # vars du Worker en local
npx prisma migrate deploy
npm run dev                     # wrangler dev sur http://localhost:8787
npm test                        # tests des connecteurs et du chiffrement
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env   # renseigner les valeurs Supabase
npm run dev            # http://localhost:5173, /api proxifié vers wrangler dev
```

### Déploiement

```bash
cd frontend && npm run build          # VITE_SUPABASE_* requis au build
cd ../backend && npm run deploy       # wrangler deploy : front + API
```

La version affichée (`0.<n>`) est calculée au build : `n` est le plus grand numéro de
PR mergée dans l'historique git (`frontend/scripts/app-version.ts`). Rien à mettre à jour à la main.

Secrets du Worker (une fois) : `npx wrangler secret put ENABLE_BANKING_APPLICATION_ID`
et `ENABLE_BANKING_PRIVATE_KEY_BASE64`,
`INTEGRATIONS_ENCRYPTION_KEY` (`openssl rand -base64 32`). Les migrations restent manuelles
(`npx prisma migrate deploy` depuis `backend/`).

Comme c'est une app mono-utilisateur, il n'y a pas d'inscription : le compte se crée depuis le dashboard Supabase (Authentication → Users → Add user, avec "Auto Confirm User" coché).

## Structure du projet

```
.
├── backend/     # API Express + Prisma, point d'entrée du Worker (wrangler.jsonc)
├── frontend/    # App React + Vite
└── docs/
    └── ADR/     # Décisions d'architecture
```

## Sécurité

L'isolation des données par utilisateur est assurée au niveau applicatif (filtre `user_id` dans `backend/src/services/entries.service.ts`). Des policies Row Level Security sont aussi posées côté Postgres (`backend/prisma/sql/enable_rls.sql`) en défense en profondeur, mais elles ne protègent pas l'API actuelle : le backend se connecte avec un rôle superuser qui bypass RLS. Voir le commentaire en tête de ce fichier SQL pour le détail.
