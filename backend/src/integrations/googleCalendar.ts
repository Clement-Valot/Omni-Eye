// backend/src/integrations/googleCalendar.ts
//
// Lit des agendas par leur adresse iCal secrète : gratuite, en lecture seule,
// sans OAuth. Un rendez-vous prévu n'est pas une activité faite : rien ne va
// dans `entries`. L'export complet est relayé au navigateur, qui l'analyse
// (frontend/src/utils/ics.ts) : tout l'historique est là sans être recopié en
// base, et le Worker n'y passe pas son temps de calcul.
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector } from './types'

const SOURCE = 'Google Agenda'
const MAX_CALENDARS = 5
const MAX_LENGTH = 20_000_000 // un Worker dispose de 128 Mo

// Hôte et forme imposés : le serveur ne doit pas aller lire n'importe quelle URL.
const SECRET_URL = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#]+\/private-[0-9a-z]+\/basic\.ics$/i

const splitUrls = (value: string): string[] => value.split(/[\s,]+/).filter(Boolean)

const CredentialsSchema = z
  .object({
    urls: z
      .string()
      .trim()
      .refine((value) => {
        const urls = splitUrls(value)
        return urls.length > 0 && urls.length <= MAX_CALENDARS && urls.every((url) => SECRET_URL.test(url))
      }, 'adresse secrète au format iCal attendue (https://calendar.google.com/…/private-…/basic.ics)'),
  })
  .strict()
type Credentials = z.infer<typeof CredentialsSchema>

async function download(url: string): Promise<string> {
  const res = await externalFetch(url, { source: SOURCE, acceptStatus: [404] })
  if (!res.ok) {
    await res.body?.cancel()
    throw appError("Google ne reconnaît plus cette adresse : copie la nouvelle dans les paramètres de l'agenda", 422)
  }
  const text = await res.text()
  if (!text.startsWith('BEGIN:VCALENDAR')) throw unexpectedResponse(SOURCE)
  if (text.length > MAX_LENGTH) throw appError('Cet agenda est trop volumineux pour être affiché', 422)
  return text
}

// Exports iCal bruts, un par agenda.
export async function downloadCalendars(credentials: unknown): Promise<string[]> {
  const { urls } = CredentialsSchema.parse(credentials)
  return Promise.all(splitUrls(urls).map(download))
}

export const googleCalendarConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify(credentials) {
    const calendars = await downloadCalendars(credentials)
    return calendars
      .map((ics) => /^X-WR-CALNAME:(.+?)\r?$/m.exec(ics)?.[1].replace(/\\([,;\\])/g, '$1') ?? 'Agenda')
      .join(', ')
      .slice(0, 200)
  },

  // Rien à importer : vérifie seulement que les adresses répondent encore.
  async sync({ credentials }) {
    await downloadCalendars(credentials)
    return { entries: [] }
  },
}
