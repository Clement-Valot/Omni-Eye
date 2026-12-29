// frontend/src/components/domain/nutrition/DishDrawing.tsx
import { useMemo } from 'react'
import type { Food, Recipe } from '@/types/nutrition'
import { dishOf, type Piece } from '@/utils/dish'

function PieceShape({ shape, size, color }: Piece) {
  switch (shape) {
    case 'leaf':
      return (
        <>
          <path d={`M0 ${-size}C${size * 0.8} ${-size * 0.4} ${size * 0.6} ${size * 0.6} 0 ${size}C${-size * 0.6} ${size * 0.6} ${-size * 0.8} ${-size * 0.4} 0 ${-size}`} fill={color} />
          <path d={`M0 ${-size * 0.7}V${size * 0.9}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={1.2} />
        </>
      )
    case 'disc':
      return (
        <>
          <circle r={size} fill={color} />
          <circle r={size * 0.5} fill="#fff" fillOpacity={0.25} />
        </>
      )
    case 'chunk':
      return <rect x={-size * 0.85} y={-size * 0.7} width={size * 1.7} height={size * 1.4} rx={size * 0.35} fill={color} />
    case 'grain':
      return <ellipse rx={size} ry={size * 0.68} fill={color} />
    case 'floret':
      return (
        <g fill={color}>
          <rect x={-size * 0.2} y={0} width={size * 0.4} height={size} rx={2} fillOpacity={0.75} />
          <circle cx={-size * 0.45} cy={0} r={size * 0.5} />
          <circle cx={size * 0.45} cy={0} r={size * 0.5} />
          <circle cy={-size * 0.35} r={size * 0.6} />
        </g>
      )
    case 'strip':
      return <rect x={-size} y={-size * 0.3} width={size * 2} height={size * 0.6} rx={size * 0.3} fill={color} />
    case 'egg':
      return (
        <>
          <ellipse rx={size} ry={size * 0.82} fill="#fffdf6" />
          <circle r={size * 0.42} fill={color} />
        </>
      )
    case 'fillet':
      return (
        <>
          <rect x={-size} y={-size * 0.5} width={size * 2} height={size} rx={size * 0.4} fill={color} />
          <path d={`M${-size * 0.5} ${-size * 0.35}l${size * 0.2} ${size * 0.7}M0 ${-size * 0.35}l${size * 0.2} ${size * 0.7}M${size * 0.5} ${-size * 0.35}l${size * 0.2} ${size * 0.7}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={2} />
        </>
      )
  }
}

export function DishDrawing({ recipe, foods }: { recipe: Pick<Recipe, 'nom' | 'ingredients'>; foods: Food[] }) {
  const { sauce, pieces } = useMemo(() => dishOf(recipe, new Map(foods.map((food) => [food.id, food]))), [recipe, foods])
  return (
    <svg aria-hidden viewBox="-160 -120 320 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full" fill="none">
      <circle cy={5} r={109} fill="#000" fillOpacity={0.12} />
      <circle r={108} fill="#fff" />
      <circle r={96} fill={sauce} stroke="#000" strokeOpacity={0.08} strokeWidth={2} />
      {pieces.map((piece, index) => (
        <g key={index} transform={`translate(${piece.x.toFixed(1)} ${piece.y.toFixed(1)}) rotate(${Math.round(piece.angle)})`} stroke="#000" strokeOpacity={0.12} strokeWidth={0.8}>
          <PieceShape {...piece} />
        </g>
      ))}
    </svg>
  )
}
