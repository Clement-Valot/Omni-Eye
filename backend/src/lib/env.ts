// backend/src/lib/env.ts
import { z } from 'zod'
import 'dotenv/config'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  SUPABASE_URL: z.string().url(),
  // Plus utilisée par middleware/auth.ts depuis le passage à la vérification
  // JWKS (Supabase a migré vers des clés de signature asymétriques — un
  // secret HS256 statique ne vérifie plus les tokens des projets migrés,
  // cf. https://supabase.com/docs/guides/auth/signing-keys). Gardée
  // optionnelle pour ne pas casser une config Railway existante qui la
  // définirait encore ; à supprimer de Railway quand Clément voudra nettoyer.
  SUPABASE_JWT_SECRET: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  BACKEND_URL: z.string().url().default('http://localhost:3000'),

  // Enable Banking (agrégation bancaire PSD2, cf. backend/src/lib/enableBanking.ts)
  // — optionnelles : absentes tant que Clément n'a pas enregistré l'application
  // dans le Control Panel Enable Banking. Le service lève une erreur explicite
  // à l'usage plutôt qu'au démarrage, pour ne pas bloquer le reste de l'app
  // tant que cette intégration n'est pas activée.
  ENABLE_BANKING_APPLICATION_ID: z.string().min(1).optional(),
  // Clé privée RSA (PEM) encodée en base64 — évite les soucis de saut de
  // ligne quand une clé PEM multi-lignes est collée dans une variable
  // d'environnement (Railway, .env Windows...).
  ENABLE_BANKING_PRIVATE_KEY_BASE64: z.string().min(1).optional(),
  ENABLE_BANKING_API_BASE_URL: z.string().url().default('https://api.enablebanking.com'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = parsed.data
