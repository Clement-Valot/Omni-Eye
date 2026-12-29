import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import express from 'express'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey, type KeyLike } from 'jose'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const services = vi.hoisted(() => ({
  entries: vi.fn(),
  goals: vi.fn(),
  publication: vi.fn(),
  publish: vi.fn(),
  journal: vi.fn(),
  transactions: vi.fn(),
  connections: vi.fn(),
  portfolio: vi.fn(async () => ({ lignes: [], historique: [], rendement: null, erreur: null })),
  saveThresholds: vi.fn(async () => ['ZZZ']),
  nutrition: vi.fn(),
  publishMenu: vi.fn(async () => ({ publie: 1 })),
}))
const auth = vi.hoisted(() => ({ keys: undefined as JWTVerifyGetKey | undefined }))
vi.mock('jose', async (original) => ({
  ...(await original<typeof import('jose')>()),
  createRemoteJWKSet: (): JWTVerifyGetKey => (header, token) => auth.keys!(header, token),
}))
vi.mock('../src/lib/env', () => ({
  env: { NODE_ENV: 'production', SUPABASE_URL: 'http://auth.test', APP_URL: 'https://app.test' },
}))
vi.mock('../src/services/entries.service', () => ({ entriesService: { list: services.entries } }))
vi.mock('../src/services/goals.service', () => ({ goalsService: { list: services.goals } }))
vi.mock('../src/services/agents.service', () => ({
  agentsService: { publication: services.publication, publish: services.publish, journal: services.journal },
}))
vi.mock('../src/services/transactions.service', () => ({ transactionsService: { list: services.transactions } }))
vi.mock('../src/services/categories.service', () => ({ categoriesService: { list: async () => ['Courses'] } }))
vi.mock('../src/services/budget.service', () => ({ budgetService: { period: async () => null, recurring: async () => [] } }))
vi.mock('../src/services/portfolio.service', () => ({
  portfolioService: { get: services.portfolio, saveThresholds: services.saveThresholds },
}))
vi.mock('../src/services/investments.service', () => ({ investmentsService: { list: async () => [] } }))
vi.mock('../src/services/nutrition.service', () => ({
  summary: ({ apports, cout }: { apports: object; cout: number | null }) => ({ ...apports, cout }),
  nutritionService: { overview: services.nutrition, publishMenu: services.publishMenu },
}))
vi.mock('../src/services/bankConnections.service', () => ({ bankConnectionsService: { list: services.connections } }))

const publication = {
  seances: [
    {
      date: '2026-12-26',
      titre: 'Force',
      dureeMin: 40,
      intensite: 'low',
      blocs: [{ nom: 'Squat', series: ['60 kg x 6', '60 kg x 6'], consigne: 'Repos 2 min' }],
    },
  ],
}

let server: Server
let base: string
let key: KeyLike
const token = (claims: Record<string, unknown>) =>
  new SignJWT({ sub: 'user-1', role: 'authenticated', ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'k' })
    .setExpirationTime('5m')
    .sign(key)

async function rpc(method: string, params?: unknown, claims: Record<string, unknown> = { client_id: 'claude' }) {
  const res = await fetch(`${base}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(claims)}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  return { status: res.status, headers: res.headers, body: (await res.json()) as any }
}

beforeAll(async () => {
  const pair = await generateKeyPair('ES256')
  key = pair.privateKey
  const jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k', alg: 'ES256' }] }
  auth.keys = createLocalJWKSet(jwks)
  const { default: mcpRouter } = await import('../src/routes/mcp')
  const { authenticate } = await import('../src/middleware/auth')
  const app = express()
  app.use(express.json())
  app.use(mcpRouter)
  app.get('/api/entries', authenticate, (_req, res) => void res.json({ ok: true }))
  await new Promise<void>((resolve) => (server = app.listen(0, resolve)))
  base = `http://localhost:${(server.address() as AddressInfo).port}`
})

afterAll(() => {
  server.close()
})

beforeEach(() => {
  vi.clearAllMocks()
  services.entries.mockResolvedValue({ data: [], total: 0 })
  services.goals.mockResolvedValue([])
  services.publication.mockResolvedValue(null)
  services.journal.mockResolvedValue([])
  services.transactions.mockResolvedValue({ data: [], total: 0 })
  services.connections.mockResolvedValue([])
})

describe('connecteur Claude', () => {
  it('sépare les jetons de Claude et les sessions Omni Eye', async () => {
    const entries = async (claims: Record<string, unknown>) =>
      (await fetch(`${base}/api/entries`, { headers: { authorization: `Bearer ${await token(claims)}` } })).status
    expect(await entries({})).toBe(200)
    expect(await entries({ client_id: 'claude' })).toBe(401)
    expect((await rpc('ping')).status).toBe(200)
    expect((await rpc('ping', {}, {})).status).toBe(401)
  })

  it("indique où demander l'accès", async () => {
    const res = await fetch(`${base}/api/mcp`, { method: 'POST' })
    expect(res.status).toBe(401)
    const path = '/.well-known/oauth-protected-resource/api/mcp'
    expect(res.headers.get('www-authenticate')).toBe(`Bearer resource_metadata="https://app.test${path}"`)
    expect(await (await fetch(base + path)).json()).toMatchObject({
      resource: 'https://app.test/api/mcp',
      authorization_servers: ['http://auth.test/auth/v1'],
    })
  })

  it('négocie la version et décrit les outils', async () => {
    const init = async (protocolVersion: string) =>
      (await rpc('initialize', { protocolVersion })).body.result.protocolVersion
    expect(await init('2025-06-18')).toBe('2025-06-18')
    expect(await init('1999-01-01')).toBe('2025-11-25')
    const { tools } = (await rpc('tools/list')).body.result
    expect(tools.map((t: any) => [t.name, t.annotations.readOnlyHint])).toEqual([
      ['turabdos_lire_sport', true],
      ['turabdos_publier', false],
      ['gauthieriche_lire_finances', true],
      ['gauthieriche_publier', false],
      ['gauthieriche_publier_seuils', false],
      ['nutrition_lire', true],
      ['nutrition_publier_aliments', false],
      ['nutrition_publier_recettes', false],
      ['nutrition_publier_menu', false],
    ])
    expect(tools[0].inputSchema.required ?? []).toEqual([])
    expect((await rpc('inconnue')).body.error.code).toBe(-32601)
  })

  it('ne transmet que le sport et la récupération', async () => {
    services.entries.mockImplementation(async (_user: string, { domain }: { domain: string }) => ({
      data: [
        domain === 'SPORT'
          ? { date: new Date('2026-12-20'), metrics: { activity: 'Course' }, notes: null }
          : { date: new Date('2026-12-20'), metrics: { sleepHours: 7, weightKg: 70, bodyFatPct: 15 }, notes: 'privé' },
      ],
    }))
    const { body } = await rpc('tools/call', { name: 'turabdos_lire_sport' })
    const read = JSON.parse(body.result.content[0].text)
    expect(read.seances).toEqual([{ date: '2026-12-20', activity: 'Course' }])
    expect(read.recuperation).toEqual([{ date: '2026-12-20', sleepHours: 7 }])
    expect(services.entries.mock.calls.map(([user, query]) => [user, query.domain])).toEqual([
      ['user-1', 'SPORT'],
      ['user-1', 'HEALTH'],
    ])
  })

  it('publie, et explique un refus sans rien enregistrer', async () => {
    await rpc('tools/call', { name: 'turabdos_publier', arguments: publication })
    expect(services.publish).toHaveBeenCalledWith('user-1', 'turabdos', publication)
    services.publish.mockClear()
    const { body } = await rpc('tools/call', { name: 'turabdos_publier', arguments: { seances: [{ ...publication.seances[0], blocs: undefined, details: 'Squat' }] } })
    expect(body.result.isError).toBe(true)
    expect(body.result.content[0].text).toContain('blocs')
    expect(services.publish).not.toHaveBeenCalled()
  })

  it('résume les finances sans lire les autres pages ni donner les identifiants bancaires', async () => {
    const solde = (date: string, balance: number) => ({
      date: new Date(date),
      metrics: { account: 'Banque', accountType: 'bank', balance, currency: 'EUR', externalAccountId: 'uid-secret' },
    })
    services.entries.mockResolvedValue({ data: [solde('2026-08-23', 900), solde('2026-08-01', 700)], total: 2 })
    const operation = (amount: number) => ({
      date: new Date('2026-08-20'), amount, currency: 'EUR', description: null, account: 'Banque', externalAccountId: 'uid-secret',
    })
    services.transactions.mockResolvedValue({ data: [operation(-0.1), operation(-0.2), operation(5)], total: 4 })
    services.connections.mockResolvedValue([
      { aspspName: 'Banque', status: 'ERROR', lastSyncedAt: new Date('2026-08-23'), sessionId: 'session-secrete' },
    ])
    const { body } = await rpc('tools/call', { name: 'gauthieriche_lire_finances', arguments: {} })
    const text = body.result.content[0].text
    expect(text).not.toContain('secret')
    expect(JSON.parse(text)).toMatchObject({
      comptes: [{ compte: 'Banque', solde: 900, date: '2026-08-23' }],
      banque: { derniereOperation: '2026-08-20', connexions: [{ banque: 'Banque', etat: 'ERROR', derniereSynchro: '2026-08-23' }] },
      parMois: [{ mois: '2026-08', revenus: 5, depenses: 0.3, operations: 3 }],
      operationsNonLues: 1,
    })
    expect(services.entries.mock.calls.map(([user, query]) => [user, query.domain])).toEqual([['user-1', 'FINANCE']])
  })

  it('publie des seuils de vente sourcés, sans toucher au reste', async () => {
    const seuil = { symbole: 'A.PA', sens: 'baisse', prix: 60, justification: 'Plus bas de novembre.', sources: [{ titre: 'Presse', url: 'https://presse.test/a' }] }
    const publish = (seuils: unknown[]) => rpc('tools/call', { name: 'gauthieriche_publier_seuils', arguments: { seuils } })
    const { body } = await publish([seuil, { ...seuil, symbole: 'ZZZ' }])
    expect(JSON.parse(body.result.content[0].text)).toEqual({ publie: true, seuils: 1, nonDetenus: ['ZZZ'] })
    expect(services.publish).not.toHaveBeenCalled()
    services.saveThresholds.mockClear()
    // Un lien qui n'est pas une page web ne doit jamais être cliquable dans l'app.
    await publish([{ ...seuil, sources: [{ titre: 'x', url: 'javascript:alert(1)' }] }])
    await publish([{ ...seuil, sources: [] }])
    expect(services.saveThresholds).not.toHaveBeenCalled()
  })

  it('donne les besoins alimentaires sans le poids', async () => {
    services.nutrition.mockResolvedValue({
      aliments: [{ id: 'a', nom: 'Riz', kcal: 350, micros: { fer: 1 }, codeBarres: null }],
      recettes: [{ id: 'r', nom: 'Bol', archivee: false, ingredients: [{ aliment: 'a', grammes: 100 }], personnes: 1, apports: { kcal: 350 }, cout: 0.2, cuisinee: 0, dernierJour: null }],
      repas: [{ id: 'x', date: '2999-01-01', moment: 'midi', recette: 'r', libre: null, personnes: 1, choisi: false }],
      profil: { poids: 71.5, objectif: 'maintien' },
      besoins: { besoins: { kcal: 2400 }, poids: 71.5, depense: 2400, source: 'montre' },
    })
    const { body } = await rpc('tools/call', { name: 'nutrition_lire', arguments: {} })
    const text = body.result.content[0].text
    expect(text).not.toContain('71.5')
    expect(JSON.parse(text)).toMatchObject({
      besoinsParJour: { kcal: 2400 },
      recettes: [{ nom: 'Bol', ingredients: [{ aliment: 'Riz', grammes: 100 }], parPersonne: { kcal: 350, cout: 0.2 }, vitaminesIncompletes: true }],
      menu: [{ date: '2999-01-01', plat: 'Bol', horsCatalogue: false }],
    })
  })

  it('refuse un menu mal formé avant de l\'enregistrer', async () => {
    const repas = { date: '2027-01-04', moment: 'midi', recette: 'Bol' }
    await rpc('tools/call', { name: 'nutrition_publier_menu', arguments: { repas: [repas] } })
    expect(services.publishMenu).toHaveBeenCalledWith('user-1', { repas: [{ ...repas, personnes: 1 }] }, expect.any(String))
    services.publishMenu.mockClear()
    await rpc('tools/call', { name: 'nutrition_publier_menu', arguments: { repas: [{ ...repas, moment: 'goûter' }] } })
    expect(services.publishMenu).not.toHaveBeenCalled()
  })

  it("n'expose pas le détail d'une erreur imprévue", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    services.entries.mockRejectedValue(new Error('column secret_x does not exist'))
    const { body } = await rpc('tools/call', { name: 'turabdos_lire_sport', arguments: {} })
    expect(body.result.isError).toBe(true)
    expect(JSON.stringify(body)).not.toContain('secret_x')
  })
})
