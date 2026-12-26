import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/env', () => ({ env: {} }))
vi.mock('../src/lib/prisma', () => ({ db: vi.fn() }))

import { maskNumbers } from '../src/agents/finances'
import { GauthierichePublication } from '../src/agents/registry'
import { normalizeTransaction } from '../src/lib/enableBanking'
import { counterparty, INTERNAL_TRANSFER, labelKey, suggestCategories } from '../src/lib/categories'
import { payday, recurringExpenses, recurringIds } from '../src/lib/recurring'
import { inPeriod, readCeilings, trackBudget } from '../src/services/budget.service'

describe('suivi du budget', () => {
  it('totalise par catégorie, déduit les remboursements et ignore les virements internes', () => {
    const op = (amount: number, category: string | null, currency = 'EUR', description: string | null = null) => ({
      amount,
      category,
      currency,
      description,
    })
    // Publication d'avant les catégories de l'utilisateur : encore lisible.
    const ceilings = readCeilings({ budget: { categories: [{ nom: 'courses', plafondMensuel: 300, motsCles: ['marché'] }] } })
    expect(
      trackBudget(
        [
          op(-2.5, 'Transport'),
          op(-20.1, 'Courses'),
          op(-10.2, 'Courses'),
          op(5, 'Courses'),
          op(-200, INTERNAL_TRANSFER),
          op(-7, null),
          op(1500, null, 'EUR', 'VIR RECU 1S DE: EMPLOYEUR SA MOTIF: PAIE'),
          op(4, null, 'EUR', 'VIR INST RE 1 DE: M ALEX DEMO DATE: 1 MOTIF: Abonnement novembre'),
          op(4, null, 'EUR', 'VIR INST RE 2 DE: M ALEX DEMO DATE: 2 MOTIF: Abonnement decembre'),
          op(500, INTERNAL_TRANSFER, 'EUR', 'topup from MOI'),
          op(1, null, 'EUR', 'MOI · Refund from Boutique'),
          op(-99, 'Courses', 'USD'),
        ],
        ceilings,
      ),
    ).toEqual({
      devise: 'EUR',
      categories: [
        { nom: 'Courses', depense: 25.3, plafond: 300 },
        { nom: 'Transport', depense: 2.5 },
      ],
      nonClasse: 6,
      revenus: [{ nom: 'Employeur Sa', cle: 'employeur sa', montant: 1500 }, { nom: 'Alex Demo', cle: 'alex demo', montant: 8 }],
    })
  })

  it("accepte une ancienne publication renvoyée par l'agent", () => {
    const { budget } = GauthierichePublication.parse({
      actions: [],
      budget: { categories: [{ nom: 'Courses', plafondMensuel: 300, motsCles: ['marché'] }], exclusions: ['livret'] },
    })
    expect(budget).toEqual({ devise: 'EUR', categories: [{ nom: 'Courses', plafondMensuel: 300 }] })
  })
})

describe('catégories mémorisées', () => {
  it("reconnaît une dépense d'un mois sur l'autre", () => {
    expect(labelKey('CARTE X1234 03/12 EXEMPLE.COM')).toBe(labelKey('CARTE X1234 05/11 EXEMPLE.COM'))
    expect(labelKey('Épicerie       1234567 · Epicerie')).toBe('epicerie')
    expect(labelKey('MOI · Refund from Epicerie')).toBe('epicerie')
    expect(labelKey('PRELEVEMENT 123 DE: ASSUREUR A')).not.toBe(labelKey('PRELEVEMENT 123 DE: ASSUREUR B'))
    expect(labelKey('CARTE X1 03/12 7-ELEVEN')).not.toBe(labelKey('CARTE X1 03/12 8-HUIT'))
    expect(labelKey('CARTE X1 03/12 7-ELEVEN')).toBe(labelKey('CARTE X1 04/11 7-ELEVEN'))
    expect(labelKey('1664')).toBe('1664')
    expect(labelKey(null)).toBeNull()
  })

  it('classe les dépenses connues et les virements entre ses comptes, sans deviner le reste', () => {
    let n = 0
    const op = (day: string, amount: number, description: string | null, category: string | null = null, externalAccountId = 'a') => ({
      id: String(++n),
      date: new Date(day),
      amount,
      currency: 'EUR',
      externalAccountId,
      description,
      category,
    })
    const result = suggestCategories([
      op('2026-12-10', -30, 'Epicerie 222'), // 1
      op('2026-12-09', -50, 'VIR INSTANTANE EMIS POUR: MOI REF: 1'), // 2
      op('2026-12-08', 50, 'MOI · topup from MOI', null, 'b'), // 3
      op('2026-12-07', -20, 'Train'), // 4 : même montant que le virement reçu d'un ami
      op('2026-12-06', 20, 'VIR INST RE DE: AMI', null, 'b'), // 5
      op('2026-11-09', -70, 'VIR INSTANTANE EMIS POUR: MOI REF: 2'), // 6 : sans contrepartie, même libellé
      op('2026-11-08', -10, null), // 7
      op('2026-11-07', -28, 'Epicerie 111', 'Courses'), // 8
      op('2026-10-07', -28, 'Epicerie 111', 'Loisirs'), // 9 : choix plus ancien
    ])
    expect(Object.fromEntries(result)).toEqual({ Courses: ['1'], [INTERNAL_TRANSFER]: ['2', '3', '6'] })
  })
})

describe('dépenses mensuelles', () => {
  const op = (day: string, amount: number, description: string, category: string | null = null) => ({
    id: day + description,
    date: new Date(day),
    amount,
    currency: 'EUR',
    externalAccountId: 'a',
    description,
    category,
  })
  const find = (operations: ReturnType<typeof op>[], today = '2026-12-25') =>
    recurringExpenses(operations.sort((a, b) => b.date.getTime() - a.date.getTime()), today)

  it('sépare deux abonnements du même fournisseur et décale les week-ends', () => {
    const label = 'PRELEVEMENT EUROPEEN 12 DE: OPERATEUR ID: FR1 MOTIF: 3'
    const found = find([
      ...['2026-10-05', '2026-11-05', '2026-12-07'].map((day) => op(day, -9, label)),
      ...['2026-10-16', '2026-11-16', '2026-12-16'].map((day) => op(day, -24, label)),
    ])
    expect(found.map(({ nom, montant, jour, prochaine }) => [nom, montant, jour, prochaine])).toEqual([
      ['Operateur', 9, 5, '2027-01-05'],
      ['Operateur', 24, 16, '2027-01-16'],
    ])
  })

  it('marque toutes les échéances, même celles d\'un abonnement arrêté', () => {
    const operations = [
      ...['2026-08-05', '2026-07-05', '2026-06-05'].map((day) => ({ ...op(day, -9, 'Ancien abonnement'), id: day })),
      { ...op('2026-08-06', -9, 'Boulangerie'), id: 'seule' },
    ]
    expect([...recurringIds(operations)]).toEqual(['2026-08-05', '2026-07-05', '2026-06-05'])
    expect(recurringExpenses([op('2026-12-20', -1, 'Autre'), ...operations], '2026-12-25')).toEqual([])
  })

  it('attend le prélèvement du mois et suit les fins de mois', () => {
    const found = find([
      op('2026-10-26', -229, 'IMPOT'), op('2026-11-26', -229, 'IMPOT'), op('2026-12-24', -5, 'Autre'),
      op('2026-10-31', -10, 'Fin'), op('2026-12-01', -10, 'Fin'),
    ])
    expect(found.map(({ nom, jour, prochaine }) => [nom, jour, prochaine])).toEqual([
      ['IMPOT', 26, '2026-12-26'],
      ['Fin', 31, '2026-12-31'],
    ])
  })

  it('repère la paye malgré un montant variable', () => {
    const employer = 'VIR RECU 12S DE: EMPLOYEUR MOTIF: PAIE'
    const operations = [
      op('2026-12-23', -5, 'Autre'), op('2026-12-10', 40, employer),
      op('2026-11-27', 3300, employer), op('2026-10-30', 3000, employer), op('2026-09-29', 2500, employer),
      op('2026-11-05', 9000, 'VIR MOI', INTERNAL_TRANSFER), op('2026-10-05', 9000, 'VIR MOI', INTERNAL_TRANSFER),
    ]
    expect(payday(operations, '2026-12-25')).toMatchObject({ nom: 'Employeur', montant: 3300, jour: 29, prochaine: '2026-12-29' })
    expect(payday(operations.slice(0, 1), '2026-12-25')).toBeNull()
  })

  it('ignore les achats irréguliers, les virements internes et les abonnements arrêtés', () => {
    expect(
      find([
        op('2026-10-22', -70, 'Jeux'), op('2026-11-27', -70, 'Jeux'),
        op('2026-11-06', -45, 'Coach'), op('2026-12-01', -45, 'Coach'), op('2026-12-08', -45, 'Coach'),
        op('2026-11-14', -500, 'VIR MOI', INTERNAL_TRANSFER), op('2026-12-14', -500, 'VIR MOI', INTERNAL_TRANSFER),
        op('2026-09-10', -12, 'Musique'), op('2026-10-10', -12, 'Musique'),
      ]),
    ).toEqual([])
  })
})

describe('libellés bancaires', () => {
  const raw = {
    transaction_amount: { amount: '12.00', currency: 'EUR' },
    credit_debit_indicator: 'DBIT' as const,
    booking_date: '2026-12-20',
    entry_reference: 'r1',
    creditor: { name: 'Boulangerie' },
    debtor: { name: 'Moi' },
  }
  const label = (change: object) => normalizeTransaction({ ...raw, ...change }, 0, 'a')?.description

  it("retient l'autre partie et le motif", () => {
    expect(label({ remittance_information: ['Carte', '20/12'] })).toBe('Boulangerie · Carte 20/12')
    expect(label({ remittance_information: ['BOULANGERIE'] })).toBe('Boulangerie')
    expect(label({ credit_debit_indicator: 'CRDT' })).toBe('Moi')
    expect(label({ creditor: null, remittance_information: null })).toBeNull()
  })

  it("donne un nom lisible à l'autre partie", () => {
    expect(counterparty('PRELEVEMENT EUROPEEN 1 DE: SFR ID: FR1 MOTIF: X')).toBe('SFR')
    expect(counterparty('VIR INST RE 12 WERO DE: MLE  JEANNE DOE DATE: 05/12/2026')).toBe('Jeanne Doe')
    expect(counterparty('CARTE X1234 19/10 EXEMPLE.COM/BILL 0,99 EUR IRLANDE COMMERCE ELECTRONIQUE')).toBe('Exemple.com/bill')
    expect(counterparty('ECHEANCE PRET N°123 CAPITAL AMORTI : 1,00')).toBe('Echeance Pret')
    expect(counterparty('Boutique 1234567 · Boutique')).toBe('Boutique')
    expect(counterparty(null)).toBe('Sans libellé')
  })

  it('masque les numéros de compte sans toucher aux commerçants', () => {
    // IBAN d'exemple public de la norme.
    expect(maskNumbers('VIR FR14 2004 1010 0505 0001 3M02 606 LOYER')).toBe('VIR …2606 LOYER')
    expect(maskNumbers('Banque · GB82WEST12345698765432')).toBe('Banque · …5432')
    expect(maskNumbers('vir gb82west12345698765432')).toBe('vir …5432')
    expect(maskNumbers('REF 123456789012')).toBe('REF …9012')
    expect(maskNumbers('CB12 CAFE SHOP PARIS 20/12/2026')).toBe('CB12 CAFE SHOP PARIS 20/12/2026')
  })
})

describe('périodes du budget', () => {
  it('reconnaît un mois, un trimestre et une année', () => {
    const months = ['2025-12', '2026-09', '2026-10', '2026-12']
    const kept = (periode: string) => months.filter((mois) => inPeriod(mois, periode))
    expect(kept('2026-12')).toEqual(['2026-12'])
    expect(kept('2026-T4')).toEqual(['2026-10', '2026-12'])
    expect(kept('2026')).toEqual(['2026-09', '2026-10', '2026-12'])
  })
})
