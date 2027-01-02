// frontend/src/types/business.ts
export type BusinessSection = 'projet' | 'organisation'

export interface BusinessNoteInput {
  rubrique: BusinessSection
  groupe: string // avancement d'un projet, ou thème d'une fiche (BUSINESS_SECTIONS)
  titre: string
  texte: string | null
  lien: string | null
  date: string | null // échéance
}

export interface BusinessNote extends BusinessNoteInput {
  id: string
  creeLe: string
}

// Mêmes groupes que backend/src/types/business.ts, dans l'ordre d'affichage.
export const BUSINESS_SECTIONS: Record<BusinessSection, { add: string; empty: string; groupLabel: string; groups: Record<string, string> }> = {
  projet: {
    add: 'Nouvelle idée',
    empty: 'Aucune idée ni projet pour le moment.',
    groupLabel: 'Avancement',
    groups: { idee: 'Idées', etude: "À l'étude", en_cours: 'En cours', pause: 'En pause', termine: 'Terminés' },
  },
  organisation: {
    add: 'Nouvelle fiche',
    empty: 'Aucune fiche pour le moment : statut juridique, démarches, banque, contrats, contacts.',
    groupLabel: 'Thème',
    groups: { structure: 'Structure juridique', demarches: 'Démarches', banque: 'Banque et comptabilité', contrats: 'Contrats et documents', contacts: 'Contacts' },
  },
}
