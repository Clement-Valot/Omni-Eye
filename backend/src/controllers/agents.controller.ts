// backend/src/controllers/agents.controller.ts
import type { NextFunction, Request, Response } from 'express'
import { isAgentId, type AgentId } from '../agents/registry'
import { appError } from '../lib/errors'
import { agentsService } from '../services/agents.service'
import { type AuthenticatedRequest, routeParam } from '../types/express'

function agentParam(req: Request): AgentId {
  const agent = routeParam(req, 'agent')
  if (!isAgentId(agent)) throw appError('Agent inconnu', 404)
  return agent
}

export async function getPublication(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await agentsService.publication(user.id, agentParam(req)) })
  } catch (err) {
    next(err)
  }
}

export async function clearPublication(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await agentsService.clear(user.id, agentParam(req))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
