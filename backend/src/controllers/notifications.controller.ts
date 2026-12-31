// backend/src/controllers/notifications.controller.ts
import { Request, Response, NextFunction } from 'express'
import { notificationsService } from '../services/notifications.service'
import type { AuthenticatedRequest } from '../types/express'
import type { MarkReadDto, SubscribeDto, UnsubscribeDto } from '../types/notification'

export async function getNotificationSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await notificationsService.settings(user.id) })
  } catch (err) {
    next(err)
  }
}

// Un essai part aussitôt : un appareil injoignable se voit maintenant, pas au
// premier rappel manqué.
export async function subscribe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const subscription = req.body as SubscribeDto
    await notificationsService.subscribe(user.id, subscription)
    const sent = await notificationsService.send(
      user.id,
      { title: 'Rappels activés', body: 'Tes tâches ménagères arriveront ici le matin.', url: '/apartment', tag: 'chores' },
      subscription.endpoint,
    )
    res.json({ data: { delivered: sent > 0 } })
  } catch (err) {
    next(err)
  }
}

export async function unsubscribe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await notificationsService.unsubscribe(user.id, (req.body as UnsubscribeDto).endpoint)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function getReadNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await notificationsService.readIds(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function markNotificationsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await notificationsService.markRead(user.id, (req.body as MarkReadDto).ids)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
