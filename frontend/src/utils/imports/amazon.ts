// frontend/src/utils/imports/amazon.ts
//
// Demande de données Amazon, dossier des commandes : une ligne par article.
// Deux formats circulent : Retail.OrderHistory.N.csv, puis Order History.csv
// depuis février 2026, avec des colonnes renommées et dans un autre ordre.
import { localIsoDate } from '@/utils/date'
import { parseCsv } from './csv'
import { ImportError, type ExportFile } from './files'
import type { ParsedImport } from './index'

const ORDER_FILE = /(^|\/)(Retail\.)?Order ?History(\.\d+)?\.csv$/i
const MAX_LABEL = 120

interface Order {
  id: string
  date: string
  cents: number
  products: string[]
}

// « 1,234.56 » ou « 1234,56 » ; null pour « Not Available ».
function parseCents(text: string): number | null {
  const value = text.replace(/[^\d.,-]/g, '')
  const amount = Number(/,\d{2}$/.test(value) ? value.replace(/\./g, '').replace(',', '.') : value.replace(/,/g, ''))
  return value && Number.isFinite(amount) ? Math.round(amount * 100) : null
}

function parseDate(text: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null
  if (text.length === 10) return text
  const at = new Date(text)
  return Number.isNaN(at.getTime()) ? null : localIsoDate(at)
}

function labelOf(products: string[]): string {
  const [first = 'Commande Amazon', ...others] = products
  const name = first.length > MAX_LABEL ? `${first.slice(0, MAX_LABEL - 1).trimEnd()}…` : first
  return others.length > 0 ? `${name} (+${others.length})` : name
}

export async function parseAmazon(files: ExportFile[]): Promise<ParsedImport> {
  const sources = files.filter((f) => ORDER_FILE.test(f.path))
  if (sources.length === 0) {
    throw new ImportError("Aucune commande dans ce fichier. Dépose l'archive reçue d'Amazon, ou Order History.csv.")
  }

  const orders = new Map<string, Order>()
  let foreign = 0
  for (const file of sources) {
    const [header = [], ...rows] = parseCsv(await file.text())
    const column = (...names: string[]) => header.findIndex((name) => names.includes(name.trim()))
    const [id, date, currency, total, product, status] = [
      column('Order ID'),
      column('Order Date'),
      column('Currency'),
      column('Total Amount', 'Total Owed'),
      column('Product Name'),
      column('Order Status'),
    ]
    if ([id, date, currency, total].includes(-1)) {
      throw new ImportError("Amazon a changé le format de ce fichier : colonnes de commande introuvables.")
    }
    // La même commande peut figurer dans deux fichiers : le premier suffit.
    const known = new Set(orders.keys())
    for (const row of rows) {
      const day = parseDate(row[date] ?? '')
      const cents = parseCents(row[total] ?? '')
      if (row.length !== header.length || !row[id] || !day || cents === null || known.has(row[id])) continue
      if (/cancel|annul/i.test(row[status] ?? '')) continue
      if (row[currency].trim() !== 'EUR') {
        foreign += 1
        continue
      }
      const order = orders.get(row[id]) ?? { id: row[id], date: day, cents: 0, products: [] }
      order.cents += cents
      const name = row[product]?.trim()
      if (name) order.products.push(name)
      orders.set(order.id, order)
    }
  }

  const paid = [...orders.values()].filter((order) => order.cents > 0)
  if (paid.length === 0) throw new ImportError('Aucune commande payée en euros dans ce fichier.')
  return {
    items: paid.map(({ id, date, cents, products }) => ({ id, date, label: labelOf(products), cost: cents / 100 })),
    summary:
      `${paid.length.toLocaleString('fr-FR')} commandes` +
      (foreign > 0 ? ` (${foreign} articles payés dans une autre devise sont ignorés)` : ''),
  }
}
