// backend/src/lib/env.ts
//
// Sur Workers (nodejs_compat, compatibility_date >= 2025-04-01), process.env
// est peuplé avec les `vars` de wrangler.jsonc et les secrets (`wrangler
// secret put`). La connexion BDD n'est PAS ici : c'est le binding HYPERDRIVE,
// lu directement dans lib/prisma.ts.
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SUPABASE_URL: z.string().url(),
  // URL publique de l'application (front + API servis par le même Worker).
  // Sert à construire le redirect_url PSD2 Enable Banking, qui doit être
  // absolu et whitelisté dans https://enablebanking.com/cp.
  APP_URL: z.string().url().default('http://localhost:8787'),

  // Enable Banking (agrégation bancaire PSD2, cf. lib/enableBanking.ts) —
  // optionnelles : le service lève une erreur explicite à l'usage plutôt
  // qu'au démarrage, pour ne pas bloquer le reste de l'app.
  ENABLE_BANKING_APPLICATION_ID: z.string().min(1).optional(),
  // Clé privée RSA (PEM PKCS8) encodée en base64 — évite les soucis de saut
  // de ligne dans un secret multi-lignes.
  ENABLE_BANKING_PRIVATE_KEY_BASE64: z.string().min(1).optional(),
  // Clé AES-256 (32 octets en base64, `openssl rand -base64 32`) chiffrant les
  // identifiants des applications connectées. Optionnelle au démarrage, comme
  // Enable Banking : seule la page Connexions en dépend. La perdre ou la
  // changer oblige à reconnecter les applications, sans perte d'entrées.
  INTEGRATIONS_ENCRYPTION_KEY: z.string().min(1).optional(),
  ENABLE_BANKING_API_BASE_URL: z.string().url().default('https://api.enablebanking.com'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  // Pas de process.exit sur Workers : une exception au chargement du module
  // fait échouer le déploiement / chaque requête avec ce message dans les logs.
  throw new Error(
    `Invalid environment variables: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
  )
}

export const env = parsed.data
