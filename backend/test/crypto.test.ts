import { expect, it } from 'vitest'
import { decryptJson, encryptJson } from '../src/lib/crypto'

it('déchiffre dans le même contexte, sans laisser la valeur lisible', async () => {
  const payload = await encryptJson({ token: 'secret-token' }, 'user-1:github')
  expect(payload).not.toContain(Buffer.from('secret-token').toString('base64').slice(0, 12))
  await expect(decryptJson(payload, 'user-1:github')).resolves.toEqual({ token: 'secret-token' })
})

it("refuse un chiffré recopié d'un autre utilisateur ou altéré", async () => {
  const payload = await encryptJson({ token: 'x' }, 'user-1:github')
  await expect(decryptJson(payload, 'user-2:github')).rejects.toMatchObject({ statusCode: 409 })
  await expect(decryptJson('v1.AAAA.AAAA', 'user-1:github')).rejects.toMatchObject({ statusCode: 409 })
})
