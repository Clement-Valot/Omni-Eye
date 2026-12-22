-- AlterTable
ALTER TABLE "entries" ADD COLUMN     "external_id" TEXT,
ADD COLUMN     "source" TEXT;

-- CreateEnum
CREATE TYPE "IntegrationStatus" AS ENUM ('ACTIVE', 'ERROR');

-- CreateTable
CREATE TABLE "integrations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "account_label" TEXT NOT NULL,
    "encrypted_credentials" TEXT NOT NULL,
    "state" JSONB,
    "status" "IntegrationStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_synced_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "integrations_user_id_provider_key" ON "integrations"("user_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "entries_user_id_source_external_id_key" ON "entries"("user_id", "source", "external_id");

-- Table réservée à l'API : RLS sans aucune policy, et retrait des droits que
-- Supabase accorde par défaut aux rôles exposés par PostgREST. Les rôles
-- n'existent pas hors Supabase (Postgres local), d'où le test.
ALTER TABLE "integrations" ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON TABLE "integrations" FROM %I', r);
    END IF;
  END LOOP;
END $$;
