import { afterEach, describe, expect, it, vi } from 'vitest'
import { notionConnector, pageIdOf, readText, readTodo } from '../src/integrations/notion'
import { dueMark, isDue, nextDue, orderChores, reminderText, type StoredChore } from '../src/lib/chores'
import { createVapidKeys, encryptPayload, isPushEndpoint, vapidHeader } from '../src/lib/webPush'

afterEach(() => vi.unstubAllGlobals())

const chore = (changes: Partial<StoredChore> = {}): StoredChore => ({ nom: 'Vitres', nombre: 1, unite: 'mois', derniere: '2026-01-31', ...changes })

describe('tâches ménagères', () => {
  it('calcule la prochaine échéance', () => {
    expect(nextDue(chore())).toBe('2026-02-28')
    expect(nextDue(chore({ nombre: 2, unite: 'semaine', derniere: '2026-12-25' }))).toBe('2027-01-08')
    expect(nextDue(chore({ nombre: 3, unite: 'jour', derniere: '2026-12-30' }))).toBe('2027-01-02')
    expect(nextDue(chore({ nombre: 13, derniere: '2026-12-15' }))).toBe('2028-01-15')
    expect(nextDue(chore({ unite: 'annee', derniere: '2028-02-29' }))).toBe('2029-02-28')
  })

  it("est due le jour même, et tant qu'elle n'a jamais été faite", () => {
    expect(isDue(chore(), '2026-02-27')).toBe(false)
    expect(isDue(chore(), '2026-02-28')).toBe(true)
    expect(isDue(chore({ derniere: null }), '2026-02-01')).toBe(true)
    expect(dueMark(chore({ derniere: null }))).toBe('jamais')
  })

  it('met les plus en retard en tête, sans montrer le repère de rappel', () => {
    const list = orderChores({ a: chore({ rappel: '2026-02-28' }), b: chore({ derniere: '2026-01-01' }), c: chore({ derniere: null }) }, '2026-02-10')
    expect(list.map(({ id, aFaire }) => [id, aFaire])).toEqual([['c', true], ['b', true], ['a', false]])
    expect(list[2]).not.toHaveProperty('rappel')
  })

  it('regroupe les tâches dans une notification', () => {
    expect(reminderText(['Vitres'])).toEqual({ title: 'Une tâche ménagère à faire', body: 'Vitres' })
    expect(reminderText(['a', 'b', 'c', 'd', 'e']).body).toBe('a, b, c, d et 1 autre')
  })
})

describe('notifications push', () => {
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' }
  const [x, y] = ((point) => [point.subarray(1, 33), point.subarray(33)].map((part) => part.toString('base64url')))(
    Buffer.from('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', 'base64url'),
  )
  const jwk = { kty: 'EC', crv: 'P-256', x, y }

  it("chiffre comme l'exemple de la RFC 8291", async () => {
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, ecdh, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, ecdh, false, ['deriveBits']),
    }
    const body = await encryptPayload(
      'When I grow up, I want to be a watermelon',
      {
        endpoint: '',
        p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      { keys, salt: Uint8Array.from(Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url')) },
    )
    expect(Buffer.from(body).toString('base64url')).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    )
  })

  it("signe pour le service de l'appareil", async () => {
    const keys = await createVapidKeys()
    const header = await vapidHeader(keys, 'https://web.push.apple.com/abc', 'https://app.test', new Date('2026-12-26T00:00:00Z'))
    const [, token, publicKey] = /^vapid t=(.+), k=(.+)$/.exec(header)!
    const [head, claims, signature] = token.split('.')
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({ aud: 'https://web.push.apple.com', exp: 1798286400, sub: 'https://app.test' })
    const key = await crypto.subtle.importKey('raw', Buffer.from(publicKey, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(signature, 'base64url'), Buffer.from(`${head}.${claims}`))
    expect(valid).toBe(true)
  })

  it("n'écrit qu'aux services des navigateurs", () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true)
    expect(isPushEndpoint('https://web.push.apple.com/x')).toBe(true)
    expect(isPushEndpoint('http://web.push.apple.com/x')).toBe(false)
    expect(isPushEndpoint('https://web.push.apple.com.pirate.test/x')).toBe(false)
    expect(isPushEndpoint('https://localhost/x')).toBe(false)
  })
})

describe('notion', () => {
  const id = '0123456789abcdef0123456789abcdef'
  const credentials = { token: 'ntn_abcdefghijklmnopqrstuvwxyz', page: `https://app.notion.com/p/Maison-${id}?pvs=4` }
  const block = (blockId: string, type: string, text: string, extra: object = {}) => ({
    id: blockId,
    type,
    has_children: false,
    [type]: { rich_text: [{ plain_text: text, href: null }], ...(type === 'to_do' && { checked: false }) },
    ...extra,
  })

  it("retrouve l'identifiant dans l'adresse", () => {
    expect(pageIdOf(credentials.page)).toBe(id)
    expect(pageIdOf('https://www.notion.so/01234567-89ab-cdef-0123-456789abcdef')).toBe(id)
    expect(pageIdOf('https://www.notion.so/Maison')).toBeNull()
  })

  it('sépare le texte des adresses', () => {
    expect(readText([{ plain_text: 'Évier : ' }, { plain_text: 'https://a.test/x', href: 'https://a.test/x' }])).toEqual({ texte: 'Évier', liens: ['https://a.test/x'] })
    expect(readText([{ plain_text: 'Hub → Magasin ' }])).toEqual({ texte: 'Hub → Magasin', liens: [] })
    expect(readText([{ plain_text: 'Piège', href: 'javascript:alert(1)' }]).liens).toEqual([])
  })

  it('lit les listes imbriquées, sans les sous-pages ni les paragraphes', async () => {
    const pages: Record<string, object[]> = {
      [id]: [
        { id: 'p', type: 'child_page', has_children: true, child_page: { title: 'Fini' } },
        block('vide', 'paragraph', ''),
        block('cuisine', 'to_do', 'Cuisine', { has_children: true }),
        { id: 'cols', type: 'column_list', has_children: true, column_list: {} },
      ],
      cuisine: [block('robot', 'to_do', 'Robot'), { ...block('lampe', 'to_do', 'Lampe'), to_do: { rich_text: [{ plain_text: 'Lampe' }], checked: true } }],
      cols: [block('rideau', 'bulleted_list_item', 'Rideaux')],
    }
    const mock = vi.fn(async (url: string) => {
      const target = /blocks\/(\w+)\/children/.exec(url)![1]
      const second = url.includes('start_cursor')
      // La page principale arrive en deux fois.
      if (target === id) return Response.json({ results: second ? pages[id].slice(2) : pages[id].slice(0, 2), next_cursor: second ? null : 'suite' })
      return Response.json({ results: pages[target], next_cursor: null })
    })
    vi.stubGlobal('fetch', mock)
    expect(await readTodo(credentials)).toMatchObject([
      { texte: 'Cuisine', fait: false, enfants: [{ texte: 'Robot', fait: false }, { texte: 'Lampe', fait: true }] },
      { texte: 'Rideaux', enfants: [] },
    ])
    expect(mock).toHaveBeenCalledTimes(4)
  })

  it("explique une page qui n'est pas partagée", async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
    await expect(notionConnector.verify(credentials)).rejects.toThrow('ajoute ta connexion')
  })
})
