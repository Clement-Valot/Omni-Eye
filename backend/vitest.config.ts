import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    env: {
      SUPABASE_URL: 'http://localhost',
      INTEGRATIONS_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), // clé de test
    },
  },
})
