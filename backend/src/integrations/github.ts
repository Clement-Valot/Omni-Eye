// backend/src/integrations/github.ts
//
// GraphQL plutôt que REST : contributionsCollection rend directement les
// commits par dépôt et par jour, dépôts privés compris si le jeton y a accès.
import { z } from 'zod'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector } from './types'

const SOURCE = 'GitHub'

const CredentialsSchema = z.object({ token: z.string().trim().min(1).max(500) }).strict()
type Credentials = z.infer<typeof CredentialsSchema>

const LoginSchema = z.object({ data: z.object({ viewer: z.object({ login: z.string() }) }) })

const CONTRIBUTIONS_QUERY = `query ($from: DateTime!, $to: DateTime!) {
  viewer {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: 100) {
        repository { databaseId nameWithOwner }
        contributions(first: 100) { nodes { occurredAt commitCount } }
      }
    }
  }
}`

const ContributionsSchema = z.object({
  data: z.object({
    viewer: z.object({
      contributionsCollection: z.object({
        commitContributionsByRepository: z.array(
          z.object({
            repository: z.object({ databaseId: z.number(), nameWithOwner: z.string() }),
            contributions: z.object({
              nodes: z.array(z.object({ occurredAt: z.string(), commitCount: z.number().int() })),
            }),
          }),
        ),
      }),
    }),
  }),
})

async function query<T>(
  token: string,
  body: { query: string; variables?: Record<string, string> },
  schema: z.ZodType<T>,
): Promise<T> {
  const res = await externalFetch('https://api.github.com/graphql', {
    source: SOURCE,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'omni-eye', // exigé par GitHub
    },
    body: JSON.stringify(body),
  })
  // Une erreur GraphQL arrive en 200 avec `data: null` : le schéma la rejette.
  const parsed = schema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

export const githubConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify({ token }) {
    const { data } = await query(token, { query: '{ viewer { login } }' }, LoginSchema)
    return data.viewer.login
  },

  async sync({ credentials, since, now }) {
    const { data } = await query(
      credentials.token,
      {
        query: CONTRIBUTIONS_QUERY,
        variables: { from: `${since}T00:00:00Z`, to: now.toISOString() },
      },
      ContributionsSchema,
    )

    const repositories = data.viewer.contributionsCollection.commitContributionsByRepository
    return {
      entries: repositories.flatMap(({ repository, contributions }) =>
        contributions.nodes.map((node) => {
          const date = node.occurredAt.slice(0, 10)
          return {
            domain: 'PERSONAL_DEVELOPMENT' as const,
            // databaseId et non le nom : un dépôt renommé garde ses entrées.
            externalId: `commits:${repository.databaseId}:${date}`,
            date,
            metrics: { commits: node.commitCount },
            defaults: { activity: repository.nameWithOwner, category: 'project' },
          }
        }),
      ),
    }
  },
}
