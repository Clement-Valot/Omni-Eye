import { describe, expect, it } from 'vitest'
import { toDomainTask } from '../src/lib/domainTasks'
import { SaveDomainTaskSchema } from '../src/types/domainTask'
import { CreateJournalSchema } from '../src/types/journal'
import { HaradaParamsSchema, SaveHaradaCellSchema } from '../src/types/harada'

describe('actions par domaine', () => {
  const task = { nom: 'Lire', domaine: 'LEISURE' as const, frequence: { nombre: 1, unite: 'semaine' as const }, derniere: '2027-01-01' }

  it('relance une routine, pas une action unique', () => {
    expect(toDomainTask('a', task, '2027-01-07')).toMatchObject({ prochaine: '2027-01-08', aFaire: false })
    expect(toDomainTask('a', task, '2027-01-08').aFaire).toBe(true)
    expect(toDomainTask('a', { ...task, frequence: null }, '2030-01-01')).toMatchObject({ prochaine: null, aFaire: false })
    expect(toDomainTask('a', { ...task, frequence: null, derniere: null }, '2027-01-01').aFaire).toBe(true)
  })

  it('refuse une fréquence « au besoin »', () => {
    const body = { nom: 'Lire', domaine: 'LEISURE', frequence: { nombre: 1, unite: 'besoin' } }
    expect(SaveDomainTaskSchema.safeParse(body).success).toBe(false)
    expect(SaveDomainTaskSchema.safeParse({ ...body, frequence: null }).success).toBe(true)
  })
})

describe('grille Harada', () => {
  it("n'accepte que les 73 cases enregistrables", () => {
    const valid = (id: string) => HaradaParamsSchema.safeParse({ id }).success
    expect(['objectif', 'p0', 'p7', 'p7-7'].every(valid)).toBe(true)
    expect(['p8', 'p0-8', 'p0-', 'objectif-1', '__proto__'].some(valid)).toBe(false)
  })

  it('refuse une case vide et une source inconnue', () => {
    const cell = { texte: 'Courir', mode: 'routine', fait: false, liens: [{ source: 'seances', id: 'x', nom: 'Séances' }] }
    expect(SaveHaradaCellSchema.safeParse(cell).success).toBe(true)
    expect(SaveHaradaCellSchema.safeParse({ ...cell, texte: ' ' }).success).toBe(false)
    expect(SaveHaradaCellSchema.safeParse({ ...cell, liens: [{ source: 'autre', id: 'x', nom: 'X' }] }).success).toBe(false)
  })

  it('garde lisible une case enregistrée avant les domaines et les fréquences', () => {
    const cell = { texte: 'Courir', mode: 'routine', fait: false, liens: [] }
    expect(SaveHaradaCellSchema.parse(cell)).toMatchObject({ domaine: null, frequence: null })
    expect(SaveHaradaCellSchema.safeParse({ ...cell, frequence: { fois: 0, nombre: 1, unite: 'mois' } }).success).toBe(false)
  })
})

describe('journal des tâches', () => {
  const ok = (cible: string, texte: string | null) => CreateJournalSchema.safeParse({ cible, date: '2027-01-02', texte }).success
  const uuid = '5f0c2b8e-1a2b-4c3d-8e9f-0123456789ab'

  it("accepte une réalisation sans commentaire, mais pas un commentaire vide", () => {
    expect([ok('routine|p0-0', null), ok('routine|p0-0', 'Fait dehors'), ok(`action|${uuid}`, 'Commencé')]).toEqual([true, true, true])
    expect([ok(`action|${uuid}`, null), ok(`action|${uuid}`, '  '), ok('sous-objectif|p0-0', null)]).toEqual([false, false, false])
  })

  it('refuse une tâche inconnue', () => {
    expect([ok('routine|p8-0', null), ok('routine|p0', null), ok('action|x', 'a'), ok(`autre|${uuid}`, 'a')]).toEqual([false, false, false, false])
  })
})
