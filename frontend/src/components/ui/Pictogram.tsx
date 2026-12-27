// frontend/src/components/ui/Pictogram.tsx
import type { EventPicto } from '@/types'
import type { StepPicto } from '@/utils/purchase'

const HAND_SIGNING = 'M3 20h18M5 16l1-4L16 2l4 4L9.5 16.5zM13 5l4 4'
const KEY = 'M8 12a4 4 0 1 0 0 8a4 4 0 1 0 0-8M11 13L20 4M15.5 8.5l3 3M18 6l2.5 2.5'

const PATHS: Record<EventPicto | StepPicto, string> = {
  projet: 'M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 12l1.5 1.5L13.5 10.5M9 17h6',
  recherche: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L21 21M7.5 10.5l3-2.7l3 2.7M8.5 10v3h4v-3',
  signature: HAND_SIGNING,
  banque: 'M3 9l9-6l9 6zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18M4 17h16',
  cles: KEY,
  demenagement: 'M3 11l9-8l9 8M5 9.5V21h14V9.5M10 21v-6h4v6',
  visite: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  offre: 'M4 4h16v12h-8l-5 4v-4H4zM8 8.5h8M8 12h5',
  document: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  argent: 'M2.5 6h19v12h-19zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M6 12h.01M18 12h.01',
  demarche: 'M4 21V4M4 5h13l-2.5 4L17 13H4',
}

export function Pictogram({ name, className }: { name: EventPicto | StepPicto; className: string }) {
  return (
    <svg aria-hidden className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={PATHS[name]} />
    </svg>
  )
}
