// Extension Chrome « Favoris Omni Eye » (fichier livré tel quel dans l'archive,
// cf. utils/chromeExtension.ts).
//
// Envoie les favoris et leur nombre de visites par jour. L'historique est lu
// ici, sur l'ordinateur : seules les visites des favoris sont transmises.

const HOURLY = 'hourly'
const CHANGED = 'changed'
const HISTORY_DAYS = 90 // Chrome ne garde pas les visites plus longtemps.
// Ni les cadres intégrés dans une page, ni les rechargements.
const IGNORED_TRANSITIONS = ['auto_subframe', 'manual_subframe', 'reload']

const pad = (n) => String(n).padStart(2, '0')
function localDay(time) {
  const d = new Date(time)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// « https://www.exemple.fr/a/b/#c » → { path: 'exemple.fr/a/b', query: '' }
function parts(url) {
  const { host, pathname, search } = new URL(url)
  return { path: host.replace(/^www\./, '') + pathname.replace(/\/+$/, ''), query: search }
}

function readBookmarks(nodes, folders = []) {
  return nodes.flatMap((node) => {
    if (node.children) return readBookmarks(node.children, node.title ? [...folders, node.title] : folders)
    if (!/^https?:\/\//i.test(node.url ?? '') || node.url.length > 2000 || !URL.canParse(node.url)) return []
    const { path, query } = parts(node.url)
    return [
      {
        url: node.url,
        title: node.title.slice(0, 300),
        folder: folders.join(' / ').slice(0, 300),
        addedAt: node.dateAdded ? localDay(node.dateAdded) : null,
        key: path + query,
      },
    ]
  })
}

// Un favori compte sa page et tout ce qui est en dessous : l'accueil d'un site
// compte donc le site entier. Une adresse à paramètres (?v=…) ne compte qu'elle.
function matchingKeys(url, keys) {
  const { path, query } = parts(url)
  const found = query && keys.has(path + query) ? [path + query] : []
  for (let current = path; current; current = current.slice(0, Math.max(current.lastIndexOf('/'), 0))) {
    if (keys.has(current)) found.push(current)
  }
  return found
}

async function readVisits(keys, since) {
  const days = {}
  const pages = await chrome.history.search({ text: '', startTime: since, maxResults: 1_000_000 })
  for (const { url } of pages) {
    if (!/^https?:\/\//i.test(url)) continue
    const matches = matchingKeys(url, keys)
    if (matches.length === 0) continue
    for (const { visitTime, transition } of await chrome.history.getVisits({ url })) {
      if (visitTime < since || IGNORED_TRANSITIONS.includes(transition)) continue
      const counts = (days[localDay(visitTime)] ??= {})
      for (const key of matches) counts[key] = (counts[key] ?? 0) + 1
    }
  }
  return days
}

// Jours entiers relus depuis la veille du dernier envoi réussi : renvoyer un
// jour le remplace, sans rien compter deux fois.
function windowStart(lastSuccess, sentKeys, keys) {
  const oldest = Date.now() - HISTORY_DAYS * 86_400_000
  // Un nouveau favori a peut-être déjà des visites : tout est relu.
  const known = new Set(sentKeys)
  const complete = lastSuccess && [...keys].every((key) => known.has(key))
  const start = new Date(complete ? Math.max(lastSuccess - 86_400_000, oldest) : oldest)
  return start.setHours(0, 0, 0, 0)
}

async function send() {
  const { endpoint, key } = await (await fetch(chrome.runtime.getURL('config.json'))).json()
  const bookmarks = readBookmarks(await chrome.bookmarks.getTree())
  if (bookmarks.length === 0) throw new Error('Aucun favori dans ce profil Chrome.')

  const { lastSuccess, sentKeys } = await chrome.storage.local.get(['lastSuccess', 'sentKeys'])
  const startedAt = Date.now()
  const keys = new Set(bookmarks.map((b) => b.key))
  const days = await readVisits(keys, windowStart(lastSuccess, sentKeys, keys))
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookmarks, days }),
  })
  if (res.status === 401) throw new Error('Clé refusée : retélécharge l’extension depuis Omni Eye.')
  if (!res.ok) throw new Error(`Omni Eye a répondu avec une erreur ${res.status}.`)
  await chrome.storage.local.set({ lastSuccess: startedAt, sentKeys: [...keys] })
  return `${bookmarks.length} favoris envoyés.`
}

let running = null
function sync() {
  running ??= send()
    .then(
      (message) => ({ ok: true, message }),
      (err) => ({ ok: false, message: err instanceof TypeError ? 'Omni Eye est injoignable.' : err.message }),
    )
    .then(async (status) => {
      await chrome.storage.local.set({ status: { ...status, at: Date.now() } })
      running = null
      return status
    })
  return running
}

function start() {
  void chrome.alarms.create(HOURLY, { periodInMinutes: 60 })
  void sync()
}

chrome.runtime.onInstalled.addListener(start)
chrome.runtime.onStartup.addListener(start)
chrome.alarms.onAlarm.addListener(() => void sync())
// Une minute d'attente : ranger dix favoris ne fait qu'un envoi.
const changed = () => void chrome.alarms.create(CHANGED, { delayInMinutes: 1 })
for (const event of ['onCreated', 'onRemoved', 'onChanged', 'onMoved']) chrome.bookmarks[event].addListener(changed)

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message !== 'sync') return false
  void sync().then(reply)
  return true // réponse asynchrone
})
