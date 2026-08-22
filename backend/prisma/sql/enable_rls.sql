-- prisma/sql/enable_rls.sql
--
-- Active Row Level Security sur entries/goals et pose les policies décrites
-- dans docs/ADR/001-stack-technique.md (user_id = auth.uid()).
--
-- IMPORTANT — lire avant d'exécuter :
-- Le backend Express se connecte à Postgres via Prisma en utilisant le rôle
-- "postgres" (super-utilisateur), pas via l'API Supabase/PostgREST. Or Postgres
-- fait TOUJOURS bypasser RLS aux super-utilisateurs et aux propriétaires de
-- table, quelles que soient les policies posées ici. Concrètement :
--   - Ces policies ne protègent PAS les appels qui passent par l'API Express
--     actuelle. Cette protection-là est assurée par le filtre `userId` dans
--     backend/src/services/entries.service.ts (WHERE user_id = req.user.id).
--   - Elles ne deviennent utiles que si un jour une requête Postgres est
--     exécutée directement avec la clé anon/authenticated de Supabase
--     (ex: appel direct depuis le frontend via @supabase/supabase-js), ou si
--     le rôle de connexion de Prisma change pour un rôle non-superuser.
-- Les poser maintenant coûte peu et prépare cette évolution ; ne pas croire
-- pour autant que l'API actuelle est protégée par RLS.
--
-- Prérequis : la migration initiale (tables entries/goals) doit déjà être appliquée.
-- Exécution : coller ce script dans Supabase → SQL Editor, ou
--   npx prisma db execute --file prisma/sql/enable_rls.sql --schema prisma/schema.prisma

ALTER TABLE "entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "goals" ENABLE ROW LEVEL SECURITY;

-- entries : lecture/écriture restreintes à son propre user_id
CREATE POLICY "entries_select_own" ON "entries"
  FOR SELECT USING (user_id = auth.uid()::text);

CREATE POLICY "entries_insert_own" ON "entries"
  FOR INSERT WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "entries_update_own" ON "entries"
  FOR UPDATE USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "entries_delete_own" ON "entries"
  FOR DELETE USING (user_id = auth.uid()::text);

-- goals : même politique
CREATE POLICY "goals_select_own" ON "goals"
  FOR SELECT USING (user_id = auth.uid()::text);

CREATE POLICY "goals_insert_own" ON "goals"
  FOR INSERT WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "goals_update_own" ON "goals"
  FOR UPDATE USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "goals_delete_own" ON "goals"
  FOR DELETE USING (user_id = auth.uid()::text);
