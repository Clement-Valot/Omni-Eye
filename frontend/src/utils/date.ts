// frontend/src/utils/date.ts

// Date calendaire LOCALE au format "YYYY-MM-DD". Ne pas utiliser
// toISOString().slice(0, 10) : c'est la date UTC, donc la veille entre minuit
// et 1 h (2 h l'été) à Paris — décalait la date par défaut des formulaires et
// le début de semaine du dashboard.
export function localIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(isoDate) + days * 86_400_000).toISOString().slice(0, 10)
}

// Nombre de jours calendaires entre aujourd'hui et `isoDate` (négatif si passé).
export function daysUntil(isoDate: string, today: Date = new Date()): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target - now) / 86_400_000)
}

// Affiche une date calendaire de l'API ("YYYY-MM-DD" ou "YYYY-MM-DDT00:00:00Z")
// sans passer par minuit UTC : new Date(isoDate) afficherait la veille pour un
// utilisateur à l'ouest d'UTC.
export function formatDay(
  isoDate: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', options)
}
