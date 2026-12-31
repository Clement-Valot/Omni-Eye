// backend/src/routes/notifications.ts
import { Router } from 'express'
import { getNotificationSettings, getReadNotifications, markNotificationsRead, subscribe, unsubscribe } from '../controllers/notifications.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { MarkReadSchema, SubscribeSchema, UnsubscribeSchema } from '../types/notification'

const router = Router()

router.use(authenticate)

router.get('/', getNotificationSettings)
router.get('/read', getReadNotifications)
router.post('/read', validate(MarkReadSchema), markNotificationsRead)
router.post('/subscriptions', validate(SubscribeSchema), subscribe)
router.post('/subscriptions/remove', validate(UnsubscribeSchema), unsubscribe)

export default router
