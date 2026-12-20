// backend/prisma.config.ts
//
// Configuration du CLI Prisma (migrate, studio, generate) — n'est PAS chargée
// par le Worker. Le CLI se connecte en direct à Supabase (DIRECT_URL, port
// 5432, sans pooler) : `prisma migrate` a besoin d'une session Postgres
// complète, incompatible avec le pooler en mode transaction.
import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // process.env plutôt que env() de prisma/config : env() lève une erreur si
  // la variable manque, ce qui casserait `prisma generate` (postinstall, CI de
  // build Cloudflare) alors que la génération n'a pas besoin de la BDD. Les
  // commandes qui s'y connectent (migrate, studio) échouent explicitement.
  datasource: { url: process.env.DIRECT_URL ?? '' },
})
