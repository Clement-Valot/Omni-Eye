import { describe, expect, it } from 'vitest'
import { googleCalendarConnector } from '../src/integrations/googleCalendar'

describe('google agenda', () => {
  it("n'accepte que l'adresse secrète de Google", () => {
    const accepts = (urls: string) => googleCalendarConnector.credentialsSchema.safeParse({ urls }).success
    const url = 'https://calendar.google.com/calendar/ical/moi%40gmail.com/private-0a1b2c/basic.ics'
    expect(accepts(url)).toBe(true)
    expect(accepts(`${url} ${url}`)).toBe(true)
    expect(accepts(url.replace('private-0a1b2c', 'public'))).toBe(false)
    expect(accepts('https://calendar.google.com.evil.fr/calendar/ical/a/private-0a/basic.ics')).toBe(false)
    expect(accepts('http://169.254.169.254/basic.ics')).toBe(false)
  })
})
