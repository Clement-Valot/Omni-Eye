// frontend/scripts/app-version.ts
import { execFileSync } from 'node:child_process'

// Sujets générés par GitHub : « Merge pull request #14 from … » (merge commit)
// ou « titre (#14) » (squash).
const PR_SUBJECT = /^Merge pull request #(\d+) from |\(#(\d+)\)$/

function git(...args: string[]): string {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60_000,
    maxBuffer: 64 * 1024 * 1024,
  }).trim()
}

/** Plus grand numéro de PR trouvé dans des sujets de commits, ou null. */
export function latestPullRequest(subjects: string[]): number | null {
  const numbers = subjects.flatMap((subject) => {
    const match = PR_SUBJECT.exec(subject)
    return match ? [Number(match[1] ?? match[2])] : []
  })
  return numbers.length > 0 ? numbers.reduce((a, b) => Math.max(a, b)) : null
}

/**
 * Version de l'application : 0.<numéro de PR>, lue dans l'historique git au
 * build. On prend le plus grand numéro et non le dernier merge : des PR mergées
 * dans le désordre (#13 puis #12) feraient sinon reculer la version.
 * Sans historique exploitable, le build continue avec « dev ».
 */
export function resolveAppVersion(): string {
  try {
    // Les CI clonent souvent avec une profondeur de 1.
    if (git('rev-parse', '--is-shallow-repository') === 'true') {
      try {
        git('fetch', '--unshallow', '--filter=blob:none', '--no-tags', 'origin')
      } catch (error) {
        console.warn('[version] historique git incomplet :', error)
      }
    }
    const latest = latestPullRequest(git('log', '--format=%s').split('\n'))
    if (latest !== null) return `0.${latest}`
    console.warn('[version] aucune PR dans l’historique git')
  } catch (error) {
    console.warn('[version] historique git illisible :', error)
  }
  return 'dev'
}
