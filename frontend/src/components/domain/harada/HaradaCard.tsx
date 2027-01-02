// frontend/src/components/domain/harada/HaradaCard.tsx
//
// Grille Harada dans une fenêtre zoomable. Le plan a les mêmes dimensions sur
// tous les appareils : seule la partie visible change.
import { useState, type KeyboardEvent } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useHaradaGrid, useLinkTargets } from '@/hooks/useHarada'
import { usePanZoom } from '@/hooks/usePanZoom'
import { cellAt, gridProgress, kindOf, linkKey } from '@/utils/harada'
import { HaradaCellButton } from './HaradaCellButton'
import { HaradaEditor } from './HaradaEditor'

const CELL = 120
const GAP = 4
const BLOCK_GAP = 14
const MARGIN = 12
const BLOCK = 3 * CELL + 2 * GAP
const WORLD = 3 * BLOCK + 2 * BLOCK_GAP + 2 * MARGIN
// En dessous, le texte d'une case ne se lit plus : toucher une case rapproche d'abord.
const READABLE = 0.7
const INDEXES = Array.from({ length: 9 }, (_, index) => index)

const offset = (index: number): number => MARGIN + index * (CELL + GAP) + Math.floor(index / 3) * (BLOCK_GAP - GAP)
const blockCenter = (index: number): number => MARGIN + Math.floor(index / 3) * (BLOCK + BLOCK_GAP) + BLOCK / 2

const ARROWS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
const CONTROL = 'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg bg-surface px-3 text-sm font-semibold text-gray-700 shadow ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50'

export function HaradaCard() {
  const grid = useHaradaGrid()
  const { targets, isLoading, isPartial } = useLinkTargets()
  const { frame, view, animated, isFit, size, handlers, zoomBy, showAll, focusOn } = usePanZoom(WORLD)
  const [active, setActive] = useState<[number, number]>([4, 4])
  const [editing, setEditing] = useState<string | null>(null)

  const byKey = new Map(targets.map((target) => [linkKey(target), target]))
  const scores = isLoading || !grid.data ? null : gridProgress(grid.data, byKey)
  const blockScale = size ? Math.min(1.3, Math.min(size.width, size.height) / (BLOCK + 2 * MARGIN)) : 1

  function select(row: number, column: number, fromKeyboard: boolean): void {
    if (fromKeyboard || view.scale >= Math.min(READABLE, blockScale)) setEditing(cellAt(row, column))
    else focusOn({ x: blockCenter(column), y: blockCenter(row) }, blockScale)
  }

  function handleKeyDown(event: KeyboardEvent): void {
    const step = ARROWS[event.key]
    if (!step) return
    event.preventDefault()
    const [row, column] = [active[0] + step[0], active[1] + step[1]]
    if (row < 0 || row > 8 || column < 0 || column > 8) return
    frame.current?.querySelectorAll<HTMLButtonElement>('[data-harada] button')[row * 9 + column].focus()
  }

  return (
    <section aria-label="Grille Harada" className="rounded-xl bg-surface p-3 shadow-sm ring-1 ring-gray-100 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600">
        <h2 className="mr-auto text-sm font-semibold text-gray-900">Mes objectifs</h2>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="harada-unique h-3.5 w-3.5 rounded" /> Action unique
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="harada-routine h-3.5 w-3.5 rounded" /> Routine ↻
        </span>
        {/* Hors de la fenêtre, pour ne couvrir aucune case. */}
        <span className="flex gap-1.5">
          <button type="button" onClick={showAll} disabled={isFit} className={CONTROL}>
            Tout voir
          </button>
          <button type="button" onClick={() => zoomBy(1 / 1.5)} disabled={isFit} aria-label="Dézoomer" className={CONTROL}>
            −
          </button>
          <button type="button" onClick={() => zoomBy(1.5)} aria-label="Zoomer" className={CONTROL}>
            +
          </button>
        </span>
      </div>
      {grid.isError && <p className="mb-3 text-sm text-red-600">Impossible de charger ta grille. Recharge la page.</p>}
      {isPartial && <p className="mb-3 text-sm text-red-600">Une partie des tâches n'a pas pu être chargée : les scores sont incomplets.</p>}

      {/* touch-none : les gestes sont gérés ici. overflow-clip : le focus ne fait pas défiler la fenêtre. */}
      <div
        ref={frame}
        {...handlers}
        onKeyDown={handleKeyDown}
        className={`h-[min(80dvh,110vw)] touch-none overflow-clip rounded-lg bg-gray-100 ${isFit ? '' : 'cursor-grab active:cursor-grabbing'}`}
      >
        {grid.data ? (
          <div
            data-harada
            className={`relative origin-top-left ${animated ? 'transition-transform duration-300 motion-reduce:transition-none' : ''}`}
            style={{ width: WORLD, height: WORLD, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            {INDEXES.flatMap((row) =>
              INDEXES.map((column) => {
                const id = cellAt(row, column)
                return (
                  <div key={`${row}-${column}`} className="absolute" style={{ left: offset(column), top: offset(row) }}>
                    <HaradaCellButton
                      id={id}
                      cell={grid.data[id]}
                      score={scores?.get(id)}
                      size={CELL}
                      isActive={active[0] === row && active[1] === column}
                      onSelect={(fromKeyboard) => select(row, column, fromKeyboard)}
                      onFocus={(fromKeyboard) => {
                        setActive([row, column])
                        if (fromKeyboard) focusOn({ x: offset(column) + CELL / 2, y: offset(row) + CELL / 2 }, Math.max(view.scale, blockScale))
                      }}
                    />
                  </div>
                )
              }),
            )}
          </div>
        ) : (
          !grid.isError && <div className="h-full animate-pulse" />
        )}
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === null ? '' : { objectif: 'Objectif principal', pilier: 'Pilier', action: 'Action' }[kindOf(editing)]}>
        {editing !== null && grid.data && <HaradaEditor key={editing} id={editing} grid={grid.data} targets={targets} onClose={() => setEditing(null)} />}
      </Modal>
    </section>
  )
}
