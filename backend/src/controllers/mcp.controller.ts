// backend/src/controllers/mcp.controller.ts
//
// Serveur MCP (connecteur personnalisé de Claude), transport Streamable HTTP
// sans session : chaque requête JSON-RPC reçoit une réponse JSON. Écrit à la
// main plutôt qu'avec le SDK : trois méthodes suffisent, sans flux SSE ni
// état à garder entre deux instances du Worker.
import type { Request, Response } from 'express'
import { z } from 'zod/v4'
import { TOOLS } from '../agents/tools'
import { env } from '../lib/env'
import type { AppError } from '../middleware/errorHandler'
import type { AuthenticatedRequest } from '../types/express'

const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26']

const RpcMessage = z.object({
  jsonrpc: z.literal('2.0'),
  // Absent : notification, qui n'attend pas de réponse.
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
})

const CallParams = z.object({ name: z.string(), arguments: z.record(z.string(), z.unknown()).default({}) })

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message)
  }
}

const TOOL_LIST = TOOLS.map((tool) => ({
  name: tool.name,
  title: tool.title,
  description: tool.description,
  inputSchema: z.toJSONSchema(tool.input, { io: 'input' }),
  annotations: {
    title: tool.title,
    readOnlyHint: tool.readOnly,
    // La publication précédente est remplacée, aucune donnée saisie n'est touchée.
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
}))

// Les erreurs d'outil reviennent dans le résultat, pour que Claude puisse
// corriger son appel ; une erreur imprévue n'expose pas son message.
async function callTool(userId: string, params: unknown) {
  const call = CallParams.safeParse(params)
  const tool = call.success ? TOOLS.find((candidate) => candidate.name === call.data.name) : undefined
  if (!call.success || !tool) throw new RpcError(-32602, 'Outil inconnu')

  const failure = (message: string) => ({ content: [{ type: 'text', text: message }], isError: true })
  const input = tool.input.safeParse(call.data.arguments)
  if (!input.success) return failure(`Arguments refusés :\n${z.prettifyError(input.error)}`)
  try {
    return { content: [{ type: 'text', text: JSON.stringify(await tool.run(userId, input.data)) }] }
  } catch (err) {
    console.error(`[mcp] ${tool.name}`, err)
    const expected = err instanceof Error && (err as AppError).statusCode !== undefined
    return failure(expected ? err.message : "Omni Eye n'a pas pu répondre. Réessaie plus tard.")
  }
}

async function dispatch(userId: string, method: string, params: Record<string, unknown> | undefined): Promise<unknown> {
  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion
      return {
        protocolVersion: PROTOCOL_VERSIONS.find((version) => version === requested) ?? PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'omni-eye', title: 'Omni Eye', version: '1.0.0' },
      }
    }
    case 'ping':
      return {}
    case 'tools/list':
      return { tools: TOOL_LIST }
    case 'tools/call':
      return callTool(userId, params)
    default:
      throw new RpcError(-32601, 'Méthode inconnue')
  }
}

export async function handleMcp(req: Request, res: Response): Promise<void> {
  const message = RpcMessage.safeParse(req.body)
  if (!message.success) {
    res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Requête invalide' } })
    return
  }
  const { id, method, params } = message.data
  if (id === undefined) {
    res.status(202).end()
    return
  }
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ jsonrpc: '2.0', id, result: await dispatch(user.id, method, params) })
  } catch (err) {
    if (!(err instanceof RpcError)) throw err
    res.json({ jsonrpc: '2.0', id, error: { code: err.code, message: err.message } })
  }
}

// Indique à Claude où demander l'accès (RFC 9728).
export function protectedResource(_req: Request, res: Response): void {
  res.json({
    resource: `${env.APP_URL}/api/mcp`,
    resource_name: 'Omni Eye',
    authorization_servers: [`${env.SUPABASE_URL}/auth/v1`],
    bearer_methods_supported: ['header'],
  })
}
