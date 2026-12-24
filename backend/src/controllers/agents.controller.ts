// backend/src/controllers/agents.controller.ts
import type { NextFunction, Request, Response } from 'express'
import { isAgentId, type AgentId } from '../agents/registry'
import { appError } from '../lib/errors'
import { parisDay } from '../agents/tools'
import { agentsService } from '../services/agents.service'
import { budgetService } from '../services/budget.service'
import type { FinishActionDto } from '../types/agent'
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

export async function getJournal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await agentsService.journal(user.id, agentParam(req)) })
  } catch (err) {
    next(err)
  }
}

export async function finishAction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await agentsService.finishAction(user.id, agentParam(req), req.body as FinishActionDto)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function reopenAction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await agentsService.reopenAction(user.id, agentParam(req), routeParam(req, 'id'))
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function getBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await budgetService.current(user.id, parisDay(new Date())) })
  } catch (err) {
    next(err)
  }
}
