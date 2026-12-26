import { describe, expect, it } from 'vitest'
import type { RecurringExpense, SpendingOperation, TodoItem } from '@/types'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { housingMonth, housingMonths } from '@/utils/housing'
import { countTodo, remainingTodo } from '@/utils/todo'

describe('tâches ménagères', () => {
  it('décrit la fréquence', () => {
    expect(frequencyLabel({ nombre: 1, unite: 'semaine' })).toBe('Toutes les semaines')
    expect(frequencyLabel({ nombre: 6, unite: 'mois' })).toBe('Tous les 6 mois')
    expect(frequencyLabel({ nombre: 2, unite: 'annee' })).toBe('Tous les 2 ans')
  })

  it("décrit l'échéance", () => {
    const today = new Date(2026, 11, 26)
    expect(dueLabel({ prochaine: null }, today)).toBe('Jamais faite')
    expect(dueLabel({ prochaine: '2026-12-26' }, today)).toBe("Aujourd'hui")
    expect(dueLabel({ prochaine: '2026-12-25' }, today)).toBe('En retard de 1 jour')
    expect(dueLabel({ prochaine: '2027-01-08' }, today)).toBe('Le 8 janvier')
  })
})

describe("dépenses de l'appartement", () => {
  const operation = (date: string, amount: number, changes: Partial<SpendingOperation> = {}) =>
    ({ id: date + amount, date, amount, currency: 'EUR', category: 'Logement', recurrente: false, ...changes }) as SpendingOperation
  const expense = (prochaine: string, categorie = 'Logement') => ({ nom: 'X', montant: 40, devise: 'EUR', categorie, prochaine }) as RecurringExpense
  const operations = [
    operation('2026-12-07', -900, { recurrente: true }),
    operation('2026-12-05', -30),
    operation('2026-12-05', -12, { category: 'Courses' }),
    operation('2026-10-05', -50),
  ]

  it('sépare fixes et variables, et ajoute les prélèvements à venir du mois en cours', () => {
    const recurring = [expense('2026-12-28'), expense('2027-01-07'), expense('2026-12-29', 'Loisirs')]
    const december = housingMonth(operations, recurring, '2026-12', '2026-12-26')
    expect([december.totalFixes, december.totalAVenir, december.totalVariables]).toEqual([900, 40, 30])
    expect(housingMonth(operations, recurring, '2026-10', '2026-12-26')).toMatchObject({ totalAVenir: 0, totalVariables: 50 })
  })

  it('garde le mois en cours même sans dépense', () => {
    expect(housingMonths(operations, '2027-01-02')).toEqual(['2027-01', '2026-12', '2026-10'])
  })
})

describe('travaux et achats', () => {
  const item = (texte: string, fait = false, enfants: TodoItem[] = []): TodoItem => ({ id: texte, texte, liens: [], fait, enfants })

  it('retire ce qui est coché et compte les lignes finales', () => {
    const items = remainingTodo([item('Cuisine', false, [item('Robot'), item('Lampe', true)]), item('Salon', true, [item('Horloge')]), item('Outils')])
    expect(items.map(({ texte, enfants }) => [texte, enfants.length])).toEqual([['Cuisine', 1], ['Outils', 0]])
    expect(countTodo(items)).toBe(2)
  })
})
