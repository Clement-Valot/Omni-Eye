// frontend/src/components/domain/nutrition/ScanPanel.tsx
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useScannedProduct } from '@/hooks/useNutrition'
import type { Food, FoodInput, ScannedProduct } from '@/types/nutrition'
import { formatNumber } from '@/utils/format'
import { productName, scoreLabel } from '@/utils/nutrition'

const VALUES: { key: keyof ScannedProduct['valeurs']; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal)' },
  { key: 'proteines', label: 'Protéines (g)' },
  { key: 'glucides', label: 'Glucides (g)' },
  { key: 'sucres', label: 'dont sucres (g)' },
  { key: 'lipides', label: 'Lipides (g)' },
  { key: 'sature', label: 'dont saturés (g)' },
  { key: 'fibres', label: 'Fibres (g)' },
  { key: 'sel', label: 'Sel (g)' },
]

// Le décodeur n'est chargé qu'ici : Safari n'a pas de lecteur de codes intégré.
function Camera({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const handler = useRef(onCode)
  handler.current = onCode

  useEffect(() => {
    let stopped = false
    let stop = (): void => {}
    void (async () => {
      try {
        const { BarcodeFormat, BrowserMultiFormatReader, DecodeHintType } = await import('@zxing/library')
        if (stopped || !video.current) return
        const formats = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]
        const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]))
        stop = () => reader.reset()
        await reader.decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1280 } } }, video.current, (result) => {
          if (result && !stopped) handler.current(result.getText())
        })
        if (stopped) stop()
      } catch {
        if (!stopped) setError("Caméra indisponible. Autorise-la dans les réglages du navigateur, ou tape le code.")
      }
    })()
    return () => {
      stopped = true
      stop()
    }
  }, [])

  if (error) return <p className="rounded-lg bg-gray-100 p-4 text-sm text-gray-700">{error}</p>
  return <video ref={video} muted playsInline aria-label="Image de la caméra" className="aspect-video w-full rounded-lg bg-black object-cover" />
}

function Product({ product, known, onAdd }: { product: ScannedProduct; known: boolean; onAdd: () => void }) {
  const score = product.note === null ? null : scoreLabel(product.note)
  const risky = product.additifs.filter(({ risque }) => risque !== null)
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div
          className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full text-white"
          style={{ backgroundColor: score?.color ?? '#6b7280' }}
        >
          <span className="text-2xl font-bold leading-none">{product.note ?? '?'}</span>
          <span className="text-xs">/ 100</span>
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-gray-900">{product.nom}</p>
          {product.marque && <p className="text-gray-600">{product.marque}</p>}
          <p className="font-medium text-gray-900">{score?.label ?? 'Pas de note : Nutri-Score inconnu'}</p>
        </div>
      </div>
      <ul className="space-y-1">
        <li>Nutri-Score : {product.nutriscore?.toUpperCase() ?? 'inconnu'}</li>
        <li>
          {product.additifs.length === 0 ? 'Aucun additif déclaré' : `${product.additifs.length} ${product.additifs.length > 1 ? 'additifs' : 'additif'}`}
          {risky.length > 0 && `, à surveiller : ${risky.map(({ code, risque }) => `${code} (${risque === 'eleve' ? 'risque élevé' : 'risque modéré'})`).join(', ')}`}
        </li>
        <li>{product.bio ? 'Bio' : 'Pas de label bio connu'}</li>
        {product.nova === 4 && <li>Produit ultra-transformé (NOVA 4)</li>}
      </ul>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
        {VALUES.map(({ key, label }) => (
          <div key={key} className="flex justify-between gap-2">
            <dt className="text-gray-600">{label}</dt>
            <dd className="tabular-nums text-gray-900">{product.valeurs[key] === null ? '?' : formatNumber(product.valeurs[key])}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-gray-500">
        Pour 100 g, d'après Open Food Facts. Note calculée par Omni Eye dans l'esprit de Yuka (60 % nutrition, 30 % additifs, 10 % bio) : elle peut différer de celle de l'application.
      </p>
      {known ? (
        <p className="font-medium text-gray-900">Déjà dans WikiFood.</p>
      ) : (
        <button type="button" onClick={onAdd} className="btn-primary px-4 py-2">
          Ajouter à WikiFood
        </button>
      )}
    </div>
  )
}

export function ScanPanel({ foods, onAdd }: { foods: Food[]; onAdd: (food: Partial<FoodInput>) => void }) {
  const [code, setCode] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const { data, error, isFetching } = useScannedProduct(code)

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    setCode(typed.trim())
  }

  function add(product: ScannedProduct): void {
    const { kcal, proteines, glucides, lipides, fibres } = product.valeurs
    onAdd({
      nom: productName(product),
      codeBarres: product.code,
      ...(kcal !== null && { kcal }),
      ...(proteines !== null && { proteines }),
      ...(glucides !== null && { glucides }),
      ...(lipides !== null && { lipides }),
      ...(fibres !== null && { fibres }),
    })
  }

  return (
    <div className="space-y-4 text-sm text-gray-700">
      {code === null && (
        <>
          <Camera onCode={setCode} />
          <form onSubmit={handleSubmit} className="flex items-end gap-2 text-xs text-gray-600">
            <label className="min-w-0 flex-1">
              Ou tape le code-barres
              <input required inputMode="numeric" pattern="\s*\d{8,14}\s*" title="8 à 14 chiffres" value={typed} onChange={(event) => setTyped(event.target.value)} className="form-field mt-1 w-full" />
            </label>
            <button type="submit" className="btn-primary px-4 py-2">
              Chercher
            </button>
          </form>
        </>
      )}
      {isFetching && <p role="status">Recherche du produit {code}…</p>}
      {error && !isFetching && (
        <p role="alert" className="text-red-600">
          {error.message}
        </p>
      )}
      {data && <Product product={data} known={foods.some(({ codeBarres }) => codeBarres === data.code)} onAdd={() => add(data)} />}
      {code !== null && !isFetching && (
        <button type="button" onClick={() => setCode(null)} className="min-h-10 font-medium text-brand-700 underline">
          Scanner un autre produit
        </button>
      )}
    </div>
  )
}
