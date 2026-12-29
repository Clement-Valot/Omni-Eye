// frontend/src/components/domain/nutrition/ProfileForm.tsx
import { useState, type FormEvent } from 'react'
import { useSaveProfile } from '@/hooks/useNutrition'
import type { NutritionProfile } from '@/types/nutrition'

const toNumber = (value: string): number | null => (value.trim() === '' ? null : Number(value))

export function ProfileForm({ profile, onClose }: { profile: NutritionProfile; onClose: () => void }) {
  const save = useSaveProfile()
  const [objectif, setObjectif] = useState(profile.objectif)
  const [sexe, setSexe] = useState<string>(profile.sexe ?? '')
  const [naissance, setNaissance] = useState(String(profile.naissance ?? ''))
  const [taille, setTaille] = useState(String(profile.taille ?? ''))
  const [poids, setPoids] = useState(String(profile.poids ?? ''))

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      { objectif, sexe: (sexe || null) as NutritionProfile['sexe'], naissance: toNumber(naissance), taille: toNumber(taille), poids: toNumber(poids) },
      { onSuccess: onClose },
    )
  }

  const input = 'form-field mt-1 w-full'
  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3 text-xs text-gray-600">
      <label className="col-span-2">
        Objectif
        <select value={objectif} onChange={(event) => setObjectif(event.target.value as NutritionProfile['objectif'])} className={input}>
          <option value="seche">Perdre du gras (15 % de calories en moins)</option>
          <option value="maintien">Rester stable</option>
          <option value="masse">Prendre du muscle (10 % de calories en plus)</option>
        </select>
      </label>
      <label>
        Sexe
        <select value={sexe} onChange={(event) => setSexe(event.target.value)} className={input}>
          <option value="">Non renseigné</option>
          <option value="homme">Homme</option>
          <option value="femme">Femme</option>
        </select>
      </label>
      <label>
        Année de naissance
        <input type="number" min={1900} max={new Date().getFullYear()} value={naissance} onChange={(event) => setNaissance(event.target.value)} className={input} />
      </label>
      <label>
        Taille (cm)
        <input type="number" min={100} max={250} step="any" value={taille} onChange={(event) => setTaille(event.target.value)} className={input} />
      </label>
      <label>
        Poids (kg)
        <input type="number" min={30} max={300} step="any" placeholder="Dernier de la page Santé" value={poids} onChange={(event) => setPoids(event.target.value)} className={input} />
      </label>
      <p className="col-span-2">
        Calories : dépense moyenne de ta montre sur 28 jours. Sans elle, estimation à partir du profil. Vitamines et minéraux : références de l'Anses pour un adulte. Ces repères ne remplacent pas un avis médical.
      </p>
      {save.error && (
        <p role="alert" className="col-span-2 text-sm text-red-600">
          {save.error.message}
        </p>
      )}
      <div className="col-span-2 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={save.isPending} className="btn-primary px-4 py-2">
          Enregistrer
        </button>
      </div>
    </form>
  )
}
