// frontend/src/utils/purchase.ts
//
// Processus d'achat immobilier dans l'ancien : six étapes génériques, dans
// lesquelles se rangent les événements réels de l'achat.
import type { EventPicto, SheetItem, SheetSection } from '@/types'
import { formatDay } from './date'

export type StepPicto = 'projet' | 'recherche' | 'signature' | 'banque' | 'cles' | 'demenagement'

export interface PurchaseStep {
  section: SheetSection
  titre: string
  duree: string
  picto: StepPicto
  actions: { titre: string; texte: string }[]
}

export const PURCHASE_STEPS: PurchaseStep[] = [
  {
    section: 'etape1',
    titre: 'Préparation du projet',
    duree: 'Environ 1 mois',
    picto: 'projet',
    actions: [
      { titre: 'Fixer le budget', texte: 'Travaux compris.' },
      { titre: 'Préparer le dossier banque', texte: "Bulletins de salaire, avis d'imposition, relevés de comptes." },
    ],
  },
  {
    section: 'etape2',
    titre: 'Recherche du bien',
    duree: 'Environ 4 mois, variable',
    picto: 'recherche',
    actions: [
      { titre: 'Préparer les questions de visite', texte: 'Liste de questions sur le bien et la copropriété.' },
      { titre: 'Visiter et évaluer', texte: "Remplir le questionnaire et la fiche d'évaluation à chaque visite." },
      { titre: 'Négocier', texte: "Négocier le prix et faire les offres d'achat." },
    ],
  },
  {
    section: 'etape3',
    titre: 'Compromis ou promesse',
    duree: 'Environ 1 mois',
    picto: 'signature',
    actions: [
      {
        titre: "Signer l'avant-contrat",
        texte: "Vendeur et acheteur s'engagent sous conditions, notamment l'obtention du prêt : sans prêt, la vente est annulée et le dépôt rendu.",
      },
      { titre: 'Verser le dépôt de garantie', texte: '5 à 10 % du prix, avec un droit de rétractation de 10 jours.' },
    ],
  },
  {
    section: 'etape4',
    titre: 'Financement',
    duree: 'Environ 2 mois',
    picto: 'banque',
    actions: [
      { titre: 'Démarcher les banques', texte: 'Rendez-vous avec les grandes banques et les banques en ligne.' },
      { titre: 'Comparer et obtenir le prêt', texte: 'Condition suspensive du compromis.' },
    ],
  },
  {
    section: 'etape5',
    titre: 'Acte authentique',
    duree: '2 à 3 mois après le compromis',
    picto: 'cles',
    actions: [
      {
        titre: 'Signer chez le notaire',
        texte: "Le prêt est débloqué, l'apport est versé, le bien devient officiellement le tien et tu reçois les clés.",
      },
    ],
  },
  {
    section: 'etape6',
    titre: "Après l'achat",
    duree: 'Environ 1 mois',
    picto: 'demenagement',
    actions: [
      { titre: 'Emménager', texte: 'Travaux éventuels, agencement, mobilier.' },
      { titre: 'Ouvrir les contrats', texte: 'Électricité, internet, assurance habitation.' },
      { titre: "Taxe d'habitation", texte: 'Uniquement pour les résidences secondaires.' },
    ],
  },
]

export const EVENT_PICTOS: Record<EventPicto, string> = {
  visite: 'Visite',
  offre: 'Offre',
  document: 'Document',
  signature: 'Signature',
  argent: 'Argent',
  cles: 'Clés',
  demarche: 'Démarche',
}

// Du plus ancien au plus récent ; sans date à la fin.
export function eventsOf(items: SheetItem[], section: SheetSection): SheetItem[] {
  return items.filter(({ rubrique }) => rubrique === section).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
}

// « 3 au 9 févr. 2026 ». null : aucun événement daté.
export function periodLabel(events: SheetItem[]): string | null {
  const days = events.flatMap(({ date }) => (date ? [date] : [])).sort()
  if (days.length === 0) return null
  const [first, last] = [days[0], days[days.length - 1]]
  const end = formatDay(last, { day: 'numeric', month: 'short', year: 'numeric' })
  if (first === last) return end
  const start = formatDay(first, {
    day: 'numeric',
    ...(first.slice(0, 7) !== last.slice(0, 7) && { month: 'short' }),
    ...(first.slice(0, 4) !== last.slice(0, 4) && { year: 'numeric' }),
  })
  return `${start} au ${end}`
}
