// frontend/src/utils/viewport.ts
//
// Zoom et déplacement d'un plan carré dans une fenêtre, comme sur une carte.
export interface View {
  x: number // position du coin du plan dans la fenêtre
  y: number
  scale: number
}
export interface Size {
  width: number
  height: number
}

export const MAX_SCALE = 2

export const fitScale = ({ width, height }: Size, world: number): number => Math.min(width, height) / world

// Centré s'il tient dans la fenêtre, sinon sans vide au bord.
const clampAxis = (position: number, scaled: number, available: number): number =>
  scaled <= available ? (available - scaled) / 2 : Math.min(0, Math.max(available - scaled, position))

export function clampView({ x, y, scale }: View, size: Size, world: number): View {
  const bounded = Math.min(MAX_SCALE, Math.max(fitScale(size, world), scale))
  return { x: clampAxis(x, world * bounded, size.width), y: clampAxis(y, world * bounded, size.height), scale: bounded }
}

// Le point de la fenêtre visé reste sous le doigt ou le curseur.
export function zoomAt(view: View, scale: number, point: { x: number; y: number }, size: Size, world: number): View {
  const next = Math.min(MAX_SCALE, Math.max(fitScale(size, world), scale))
  const ratio = next / view.scale
  return clampView({ x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio, scale: next }, size, world)
}

export const centerOn = (point: { x: number; y: number }, scale: number, size: Size, world: number): View =>
  clampView({ x: size.width / 2 - point.x * scale, y: size.height / 2 - point.y * scale, scale }, size, world)
