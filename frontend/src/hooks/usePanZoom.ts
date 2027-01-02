// frontend/src/hooks/usePanZoom.ts
//
// Gestes d'une carte : un doigt (ou la souris) déplace, deux doigts ou un
// pincement sur le pavé tactile zooment. Plan entier à l'écran : le doigt et la
// molette font défiler la page, pour ne jamais y rester coincé.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { centerOn, clampView, fitScale, zoomAt, type Size, type View } from '@/utils/viewport'

const DRAG_THRESHOLD = 6
type Point = { x: number; y: number }

export function usePanZoom(world: number) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 0 })
  const [animated, setAnimated] = useState(false)
  const pointers = useRef(new Map<number, Point>())
  const start = useRef<Point | null>(null)
  const moved = useRef(false)
  const current = useRef({ view, size })
  current.current = { view, size }

  const fit = size ? fitScale(size, world) : 0
  const isFit = view.scale <= fit * 1.001

  const local = useCallback((point: { clientX: number; clientY: number }): Point => {
    const box = frame.current!.getBoundingClientRect()
    return { x: point.clientX - box.left, y: point.clientY - box.top }
  }, [])

  useLayoutEffect(() => {
    const element = frame.current!
    const measure = (): void => {
      const next = { width: element.clientWidth, height: element.clientHeight }
      const { view: old, size: before } = current.current
      const wasFit = !before || old.scale <= fitScale(before, world) * 1.001
      setSize(next)
      setAnimated(false)
      setView(clampView(wasFit ? { x: 0, y: 0, scale: 0 } : old, next, world))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [world])

  // Écouteur natif : React pose « wheel » en passif, sans preventDefault possible.
  useEffect(() => {
    const element = frame.current!
    const onWheel = (event: WheelEvent): void => {
      const { view: old, size: box } = current.current
      if (!box) return
      const isZoom = event.ctrlKey || event.metaKey
      // Firefox compte la molette en lignes.
      const unit = event.deltaMode === 1 ? 16 : 1
      const next = isZoom
        ? zoomAt(old, old.scale * Math.exp(-Math.max(-60, Math.min(60, event.deltaY * unit)) * 0.01), local(event), box, world)
        : clampView({ ...old, x: old.x - event.deltaX * unit, y: old.y - event.deltaY * unit }, box, world)
      if (!isZoom && next.x === old.x && next.y === old.y) return // au bord : la page défile
      event.preventDefault()
      current.current.view = next
      setAnimated(false)
      setView(next)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [local, world])

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (pointers.current.size === 0) {
      moved.current = false
      start.current = { x: event.clientX, y: event.clientY }
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  function onPointerMove(event: PointerEvent): void {
    const before = pointers.current.get(event.pointerId)
    const { view: old, size: box } = current.current
    if (!before || !box) return
    if (event.pointerType === 'mouse' && event.buttons === 0) return release(event)
    const now = { x: event.clientX, y: event.clientY }
    if (!moved.current) {
      if (pointers.current.size === 1 && Math.hypot(now.x - start.current!.x, now.y - start.current!.y) < DRAG_THRESHOLD) return
      moved.current = true
      setAnimated(false)
    }
    frame.current!.setPointerCapture(event.pointerId)
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    pointers.current.set(event.pointerId, now)
    let next: View
    if (other) {
      const distance = (point: Point): number => Math.max(1, Math.hypot(point.x - other.x, point.y - other.y))
      const middle = (point: Point): Point => local({ clientX: (point.x + other.x) / 2, clientY: (point.y + other.y) / 2 })
      const [from, to] = [middle(before), middle(now)]
      const zoomed = zoomAt(old, (old.scale * distance(now)) / distance(before), from, box, world)
      next = clampView({ ...zoomed, x: zoomed.x + to.x - from.x, y: zoomed.y + to.y - from.y }, box, world)
    } else {
      if (event.pointerType !== 'mouse' && old.scale <= fitScale(box, world) * 1.001) {
        window.scrollBy(0, before.y - now.y)
        return
      }
      next = clampView({ ...old, x: old.x + now.x - before.x, y: old.y + now.y - before.y }, box, world)
    }
    // Plusieurs mouvements peuvent précéder le rendu suivant.
    current.current.view = next
    setView(next)
  }

  function release(event: PointerEvent): void {
    pointers.current.delete(event.pointerId)
  }

  // Fin d'un glissement : ce n'est pas un clic sur la case.
  function onClickCapture(event: MouseEvent): void {
    // detail 0 : clavier.
    if (!moved.current || event.detail === 0) return
    moved.current = false
    event.stopPropagation()
    event.preventDefault()
  }

  function moveTo(next: View): void {
    setAnimated(true)
    setView(next)
  }

  return {
    frame,
    view,
    animated,
    isFit,
    size,
    handlers: { onPointerDown, onPointerMove, onPointerUp: release, onPointerCancel: release, onClickCapture },
    zoomBy: (factor: number) => size && moveTo(zoomAt(view, view.scale * factor, { x: size.width / 2, y: size.height / 2 }, size, world)),
    showAll: () => size && moveTo(clampView({ x: 0, y: 0, scale: 0 }, size, world)),
    focusOn: (point: Point, scale: number) => size && moveTo(centerOn(point, scale, size, world)),
  }
}
