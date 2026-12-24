// frontend/src/utils/imports/titles.ts
//
// Titres français à partir d'identifiants TMDB, par Wikidata : gratuit et sans
// clé, contrairement à l'API de TMDB. Seuls des identifiants de films et de
// séries sont envoyés.
const ENDPOINT = 'https://query.wikidata.org/sparql'
const PROPERTIES = { movie: 'P4947', tv: 'P4983' } as const
const BATCH = 200
const TIMEOUT_MS = 30_000

interface SparqlResult {
  results?: { bindings?: { id?: { value: string }; itemLabel?: { value: string } }[] }
}

function query(property: string, ids: number[]): string {
  const values = ids.map((id) => `"${id}"`).join(' ')
  return (
    `SELECT ?id ?itemLabel WHERE { VALUES ?id { ${values} } ?item wdt:${property} ?id. ` +
    'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,mul,es,de,ja". } }'
  )
}

// Un échec laisse les titres absents : l'import reste possible sans eux.
export async function fetchTitles(type: 'movie' | 'tv', ids: number[]): Promise<Map<number, string>> {
  const titles = new Map<number, string>()
  for (let i = 0; i < ids.length; i += BATCH) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json' },
        body: new URLSearchParams({ query: query(PROPERTIES[type], ids.slice(i, i + BATCH)) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) continue
      const { results } = (await res.json()) as SparqlResult
      for (const { id, itemLabel } of results?.bindings ?? []) {
        // Sans libellé, Wikidata rend son propre identifiant (« Q123 »).
        if (!id || !itemLabel || /^Q\d+$/.test(itemLabel.value) || titles.has(Number(id.value))) continue
        titles.set(Number(id.value), itemLabel.value.slice(0, 150))
      }
    } catch {
      // Réseau coupé ou service en panne.
    }
  }
  return titles
}
