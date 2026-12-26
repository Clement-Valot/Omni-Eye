// frontend/src/utils/imports/portfolio.ts
//
// Tableau Excel des actions détenues : placement, entreprise, nombre d'actions,
// prix d'achat. Les autres colonnes (prix actuel, plus-value) sont recalculées.
import type { Position } from '@/types'
import { ImportError, listFiles } from './files'

type Cell = string | number | null

// Symboles Yahoo Finance des noms courants. Un nom absent est à compléter à la main.
const SYMBOLS: Array<[string, string]> = [
  ['accor', 'AC.PA'], ['air liquide', 'AI.PA'], ['airbus', 'AIR.PA'], ['arcelormittal', 'MT.AS'], ['axa', 'CS.PA'],
  ['bnp paribas', 'BNP.PA'], ['bouygues', 'EN.PA'], ['bureau veritas', 'BVI.PA'], ['capgemini', 'CAP.PA'], ['carrefour', 'CA.PA'],
  ['credit agricole', 'ACA.PA'], ['danone', 'BN.PA'], ['dassault aviation', 'AM.PA'], ['dassault systemes', 'DSY.PA'],
  ['eiffage', 'FGR.PA'], ['engie', 'ENGI.PA'], ['essilorluxottica', 'EL.PA'], ['hermes', 'RMS.PA'], ['kering', 'KER.PA'],
  ['legrand', 'LR.PA'], ['l oreal', 'OR.PA'], ['lvmh', 'MC.PA'], ['michelin', 'ML.PA'], ['orange', 'ORA.PA'],
  ['pernod ricard', 'RI.PA'], ['publicis', 'PUB.PA'], ['renault', 'RNO.PA'], ['safran', 'SAF.PA'], ['saint gobain', 'SGO.PA'],
  ['sanofi', 'SAN.PA'], ['schneider electric', 'SU.PA'], ['societe generale', 'GLE.PA'], ['stellantis', 'STLAP.PA'],
  ['stmicroelectronics', 'STMPA.PA'], ['thales', 'HO.PA'], ['totalenergies', 'TTE.PA'], ['total energies', 'TTE.PA'],
  ['unibail', 'URW.PA'], ['veolia', 'VIE.PA'], ['vinci', 'DG.PA'], ['amundi cac 40', 'CAC.PA'],
  ['adobe', 'ADBE'], ['airbnb', 'ABNB'], ['alphabet a', 'GOOGL'], ['alphabet c', 'GOOG'], ['alphabet', 'GOOGL'], ['amazon', 'AMZN'],
  ['amd', 'AMD'], ['apple', 'AAPL'], ['asml', 'ASML.AS'], ['broadcom', 'AVGO'], ['coca cola', 'KO'], ['intel', 'INTC'],
  ['mastercard', 'MA'], ['meta', 'META'], ['microsoft', 'MSFT'], ['netflix', 'NFLX'], ['nvidia', 'NVDA'], ['palantir', 'PLTR'],
  ['paypal', 'PYPL'], ['salesforce', 'CRM'], ['sap', 'SAP.DE'], ['siemens', 'SIE.DE'], ['spotify', 'SPOT'], ['tesla', 'TSLA'],
  ['uber', 'UBER'], ['visa', 'V'],
]

const fold = (value: unknown): string =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// Mot entier au début du nom : « Orange SA » oui, « Orangina » non.
export function guessSymbol(name: string): string {
  const folded = `${fold(name)} `
  return SYMBOLS.find(([known]) => folded.startsWith(`${known} `))?.[1] ?? ''
}

export const parseDecimal = (value: unknown): number =>
  typeof value === 'number' ? value : Number(String(value ?? '').replace(/[\s\u202f\u00a0€]/g, '').replace(',', '.') || NaN)

// Date Excel (nombre de jours depuis le 30/12/1899) ou texte « 12/03/2024 ».
export function toIsoDate(value: Cell | undefined): string | undefined {
  const french = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(String(value ?? '').trim())
  const time =
    typeof value === 'number' ? Date.UTC(1899, 11, 30 + Math.floor(value))
    : french ? Date.UTC(Number(french[3]), Number(french[2]) - 1, Number(french[1]))
    : NaN
  return Number.isNaN(time) ? undefined : new Date(time).toISOString().slice(0, 10)
}

// Lignes du tableau, sans tenir compte de sa position dans la feuille. Les
// lignes sans nombre d'actions ni prix (total, notes) sont ignorées.
export function toPositions(rows: Cell[][]): Position[] {
  const headers = rows.map((row) => row.map(fold))
  const start = headers.findIndex((row) => row.some((cell) => /^prix.*achat/.test(cell)) && row.some((cell) => /^(nombre|quantite)/.test(cell)))
  if (start === -1) throw new ImportError("Colonnes introuvables : il faut au moins l'entreprise, le nombre d'actions et le prix d'achat.")
  const column = (pattern: RegExp): number => headers[start].findIndex((cell) => pattern.test(cell))
  const placement = column(/^(placement|compte|support)/)
  const company = column(/^(entreprise|valeur$|nom|action$|titre)/)
  const count = column(/^(nombre|quantite)/)
  const price = column(/^prix.*achat/)
  const symbol = column(/^(symbole|ticker)/)
  const date = column(/^date($|.*achat)/)

  let currentPlacement = 'Portefeuille'
  return rows.slice(start + 1).flatMap((row) => {
    const text = (index: number): string => (index === -1 ? '' : String(row[index] ?? '').trim())
    // Cellules fusionnées : le placement n'est écrit que sur la première ligne.
    if (text(placement)) currentPlacement = text(placement)
    const valeur = text(company)
    const nombre = parseDecimal(row[count])
    const prixAchat = parseDecimal(row[price])
    if (!valeur || !(nombre > 0) || !(prixAchat > 0)) return []
    return [{ placement: currentPlacement, valeur, symbole: text(symbol).toUpperCase() || guessSymbol(valeur), nombre, prixAchat, dateAchat: date === -1 ? undefined : toIsoDate(row[date]) }]
  })
}

const elements = (parent: Document | Element, name: string): Element[] => [...parent.getElementsByTagNameNS('*', name)]

// Première feuille du classeur, valeurs enregistrées par Excel.
async function readSheet(file: File): Promise<Cell[][]> {
  const files = await listFiles([file])
  const open = async (path: RegExp): Promise<Document | null> => {
    const text = await files.find((entry) => path.test(entry.path))?.text()
    return text === undefined ? null : new DOMParser().parseFromString(text, 'application/xml')
  }
  const sheet = await open(/^xl\/worksheets\/sheet1\.xml$/)
  if (!sheet) throw new ImportError('Dépose un classeur Excel au format .xlsx.')
  const strings = await open(/^xl\/sharedStrings\.xml$/)
  const textOf = (parent: Element): string => elements(parent, 't').map((node) => node.textContent ?? '').join('')
  const shared = strings ? elements(strings, 'si').map(textOf) : []

  return elements(sheet, 'row').map((row) => {
    const cells: Cell[] = []
    for (const cell of elements(row, 'c')) {
      const letters = /^[A-Z]+/.exec(cell.getAttribute('r') ?? '')?.[0] ?? ''
      const index = [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1
      const type = cell.getAttribute('t')
      const value = elements(cell, 'v')[0]?.textContent ?? null
      if (index < 0) continue
      if (type === 's') cells[index] = shared[Number(value)] ?? null
      else if (type === 'inlineStr') cells[index] = textOf(cell)
      else cells[index] = value === null || type === 'str' ? value : Number(value)
    }
    return Array.from(cells, (value) => value ?? null)
  })
}

export async function readPortfolio(file: File): Promise<Position[]> {
  const positions = toPositions(await readSheet(file))
  if (positions.length === 0) throw new ImportError('Aucune action lisible dans ce tableau.')
  return positions
}
