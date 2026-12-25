// frontend/src/utils/pie.ts
//
// Géométrie du camembert, centrée sur (0, 0). Angles en radians depuis midi,
// dans le sens des aiguilles d'une montre.
export interface Sector {
  start: number
  end: number
}

const FULL = 2 * Math.PI

export function sectorsOf(values: number[]): Sector[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  let angle = 0
  return values.map((value) => {
    const start = angle
    angle += (value / total) * FULL
    return { start, end: angle }
  })
}

const at = (angle: number, radius: number): [number, number] => [Math.sin(angle) * radius, -Math.cos(angle) * radius]

export function sectorPath({ start, end }: Sector, radius: number): string {
  // Un arc complet a le même début et la même fin : SVG ne le tracerait pas.
  if (end - start > FULL - 1e-6) return `M0 ${-radius}A${radius} ${radius} 0 1 1 0 ${radius}A${radius} ${radius} 0 1 1 0 ${-radius}Z`
  const [x1, y1] = at(start, radius)
  const [x2, y2] = at(end, radius)
  return `M0 0L${x1} ${y1}A${radius} ${radius} 0 ${end - start > Math.PI ? 1 : 0} 1 ${x2} ${y2}Z`
}

// Centre d'un texte de `width` × `height` entièrement contenu dans la part, ou
// null s'il n'y tient pas.
export function labelSpot(sector: Sector, radius: number, width: number, height: number): [number, number] | null {
  if (sector.end - sector.start > FULL - 1e-6) return [0, 0]
  const middle = (sector.start + sector.end) / 2
  const isInside = (x: number, y: number): boolean => {
    if (Math.hypot(x, y) > radius) return false
    const angle = (Math.atan2(x, -y) + FULL) % FULL
    return angle >= sector.start && angle <= sector.end
  }
  for (const ratio of [0.62, 0.7, 0.55, 0.78, 0.48]) {
    const [x, y] = at(middle, radius * ratio)
    const corners = [-1, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [x + (dx * width) / 2, y + (dy * height) / 2] as const))
    if (corners.every(([cx, cy]) => isInside(cx, cy))) return [x, y]
  }
  return null
}
