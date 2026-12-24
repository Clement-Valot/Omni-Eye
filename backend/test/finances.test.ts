import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/env', () => ({ env: {} }))
vi.mock('../src/lib/prisma', () => ({ db: vi.fn() }))

import { maskNumbers } from '../src/agents/finances'
import { GauthierichePublication } from '../src/agents/registry'
import { normalizeTransaction } from '../src/lib/enableBanking'
import { trackBudget } from '../src/services/budget.service'

describe('suivi du budget', () => {
  it('classe par mots-clés, déduit les remboursements et ignore les virements internes', () => {
    const { budget } = GauthierichePublication.parse({
      actions: [],
      budget: {
        categories: [
          { nom: 'Courses', plafondMensuel: 300, motsCles: ['épicerie', 'marché'] },
          { nom: 'Transport', plafondMensuel: 80, motsCles: ['metro'] },
        ],
        exclusions: ['vers livret'],
      },
    })
    const op = (amount: number, description: string | null, currency = 'EUR') => ({ amount, description, currency })
    expect(
      trackBudget(budget!, '2026-12', [
        op(-20.1, 'EPICERIE DU COIN'),
        op(-10.2, 'Marché bio'),
        op(5, 'Épicerie · remboursement'),
        op(-2.5, 'MÉTRO'),
        op(-200, 'Vers Livret A'),
        op(-7, null),
        op(1500, 'Salaire'),
        op(-99, 'epicerie', 'USD'),
      ]),
    ).toEqual({
      mois: '2026-12',
      devise: 'EUR',
      categories: [
        { nom: 'Courses', plafond: 300, depense: 25.3 },
        { nom: 'Transport', plafond: 80, depense: 2.5 },
      ],
      nonClasse: 7,
    })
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

  it('masque les numéros de compte sans toucher aux commerçants', () => {
    // IBAN d'exemple public de la norme.
    expect(maskNumbers('VIR FR14 2004 1010 0505 0001 3M02 606 LOYER')).toBe('VIR …2606 LOYER')
    expect(maskNumbers('Banque · GB82WEST12345698765432')).toBe('Banque · …5432')
    expect(maskNumbers('vir gb82west12345698765432')).toBe('vir …5432')
    expect(maskNumbers('REF 123456789012')).toBe('REF …9012')
    expect(maskNumbers('CB12 CAFE SHOP PARIS 20/12/2026')).toBe('CB12 CAFE SHOP PARIS 20/12/2026')
  })
})
