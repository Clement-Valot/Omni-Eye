# Omni Eye

Outil web personnel de suivi et de visualisation de mes activités quotidiennes — sport, santé, nutrition, développement personnel, lecture, loisirs, finance, appartement — avec un double objectif : suivre précisément mon évolution dans le temps, et construire une feuille de route pour m'améliorer en continu.

## Stack

- **Frontend** : React 18 + Vite + TypeScript (strict) + TailwindCSS + TanStack Query + Zustand
- **Backend** : Node.js 20 / Express + TypeScript
- **ORM** : Prisma
- **Base de données** : PostgreSQL 15 (Supabase)
- **Auth** : Supabase Auth (JWT)
- **Hébergement (prévu)** : Netlify (frontend) + Railway (backend)

Détail des choix et des trade-offs : [`docs/ADR/001-stack-technique.md`](docs/ADR/001-stack-technique.md)

## État d'avancement

- [x] Scaffolding frontend/backend, auth Supabase (login, routes protégées)
- [x] API CRUD `/api/entries`, isolée par utilisateur
- [x] Domaine pilote **Sport** (formulaire de saisie, historique, suppression) — sert de modèle pour les domaines suivants
- [x] Dashboard branché sur les vraies données (entrées du jour/semaine, activité récente)
- [ ] Domaines restants : Santé, Nutrition, Développement personnel, Lecture, Loisirs, Finance, Appartement
- [ ] API Goals (objectifs par domaine)
- [ ] Déploiement (Netlify + Railway)

## Prérequis

- Node.js 20+
- Un projet Supabase (Postgres + Auth)

## Installation

```bash
git clone https://github.com/Clement-Valot/Omni-Eye.git
cd Omni-Eye
```

### Backend

```bash
cd backend
npm install
cp .env.example .env   # renseigner les valeurs Supabase (voir commentaires dans le fichier)
npx prisma migrate dev
npm run dev
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env   # renseigner les valeurs Supabase
npm run dev
```

L'app est accessible sur `http://localhost:5173`, l'API sur `http://localhost:3000`.

Comme c'est une app mono-utilisateur, il n'y a pas d'inscription : le compte se crée depuis le dashboard Supabase (Authentication → Users → Add user, avec "Auto Confirm User" coché).

## Structure du projet

```
.
├── backend/     # API Express + Prisma
├── frontend/    # App React + Vite
└── docs/
    └── ADR/     # Décisions d'architecture
```

## Sécurité

L'isolation des données par utilisateur est assurée au niveau applicatif (filtre `user_id` dans `backend/src/services/entries.service.ts`). Des policies Row Level Security sont aussi posées côté Postgres (`backend/prisma/sql/enable_rls.sql`) en défense en profondeur, mais elles ne protègent pas l'API actuelle : le backend se connecte avec un rôle superuser qui bypass RLS. Voir le commentaire en tête de ce fichier SQL pour le détail.
