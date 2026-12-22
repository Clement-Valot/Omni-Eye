// backend/src/integrations/steam.ts
//
// Steam n'expose pas de sessions, seulement le temps de jeu cumulé par jeu.
// Le temps par jour est donc la différence entre deux synchros : rien avant la
// connexion ne peut être reconstitué, et la première synchro pose la référence.
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector } from './types'

const SOURCE = 'Steam'
const BASE_URL = 'https://api.steampowered.com'
const HOUR_MS = 3_600_000

const CredentialsSchema = z
  .object({
    apiKey: z.string().trim().regex(/^[0-9A-Fa-f]{32}$/, '32 caractères hexadécimaux attendus'),
    steamId: z.string().trim().regex(/^\d{17}$/, 'SteamID64 à 17 chiffres attendu'),
  })
  .strict()
type Credentials = z.infer<typeof CredentialsSchema>

const PlayerSchema = z.object({
  response: z.object({ players: z.array(z.object({ personaname: z.string() })) }),
})

const OwnedGamesSchema = z.object({
  response: z.object({
    games: z
      .array(z.object({ appid: z.number(), name: z.string().optional(), playtime_forever: z.number() }))
      .optional(),
  }),
})

const StateSchema = z.object({
  steamId: z.string(), // un autre compte repart d'une nouvelle référence
  totals: z.record(z.number()), // minutes cumulées par appid, à la dernière synchro
  day: z.string(),
  dayMinutes: z.record(z.number()), // minutes déjà attribuées à `day`
})

async function get<T>(
  credentials: Credentials,
  path: string,
  params: Record<string, string>,
  schema: z.ZodType<T>,
): Promise<T> {
  const res = await externalFetch(`${BASE_URL}${path}?${new URLSearchParams(params)}`, {
    source: SOURCE,
    headers: { 'x-webapi-key': credentials.apiKey }, // hors de l'URL, donc hors des logs
  })
  const parsed = schema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function ownedGames(credentials: Credentials) {
  const { response } = await get(
    credentials,
    '/IPlayerService/GetOwnedGames/v1/',
    { steamid: credentials.steamId, include_appinfo: 'true', include_played_free_games: 'true' },
    OwnedGamesSchema,
  )
  if (!response.games) {
    throw appError('Steam ne montre aucun jeu : passe « Détails des jeux » en public dans ton profil', 422)
  }
  return response.games
}

// Jour vécu à Paris : la synchro de 3 h ou 4 h du matin et les parties
// terminées après minuit comptent pour la veille.
export function playDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(
    new Date(now.getTime() - 5 * HOUR_MS),
  )
}

export const steamConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify(credentials) {
    const { response } = await get(
      credentials,
      '/ISteamUser/GetPlayerSummaries/v2/',
      { steamids: credentials.steamId },
      PlayerSchema,
    )
    const player = response.players[0]
    if (!player) throw appError('Aucun profil Steam ne correspond à ce SteamID64', 422)
    await ownedGames(credentials)
    return player.personaname
  },

  async sync({ credentials, now, state }) {
    const games = await ownedGames(credentials)
    const totals = Object.fromEntries(
      games.filter((g) => g.playtime_forever > 0).map((g) => [String(g.appid), g.playtime_forever]),
    )
    const day = playDay(now)
    const previous = StateSchema.safeParse(state)
    const { steamId } = credentials
    if (!previous.success || previous.data.steamId !== steamId) {
      return { entries: [], state: { steamId, totals, day, dayMinutes: {} } }
    }

    // Total du jour tenu dans le curseur : rejouer une synchro réécrit la même
    // valeur au lieu de l'ajouter une seconde fois.
    const dayMinutes: Record<string, number> = previous.data.day === day ? { ...previous.data.dayMinutes } : {}
    const entries = []
    for (const game of games) {
      const id = String(game.appid)
      const played = game.playtime_forever - (previous.data.totals[id] ?? 0)
      if (played <= 0) continue
      dayMinutes[id] = Math.min((dayMinutes[id] ?? 0) + played, 1440)
      entries.push({
        domain: 'LEISURE' as const,
        externalId: `play:${id}:${day}`,
        date: day,
        metrics: { durationMin: dayMinutes[id] },
        defaults: { activity: (game.name?.trim() || `Jeu ${id}`).slice(0, 200), category: 'game' },
      })
    }
    // Un jeu absent de la réponse garde son compteur : son retour dans la
    // bibliothèque ne doit pas compter tout son temps de jeu d'un coup.
    return { entries, state: { steamId, totals: { ...previous.data.totals, ...totals }, day, dayMinutes } }
  },
}
