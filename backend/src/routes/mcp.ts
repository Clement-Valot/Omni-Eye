import { Router } from 'express'
import { handleMcp, protectedResource } from '../controllers/mcp.controller'
import { authenticateMcp, MCP_PATH, RESOURCE_METADATA_PATH } from '../middleware/auth'

const router = Router()

router.get(RESOURCE_METADATA_PATH, protectedResource)
router.post(MCP_PATH, authenticateMcp, handleMcp)
// Ni flux d'événements ni session à fermer.
router.all(MCP_PATH, (_req, res) => {
  res.status(405).set('Allow', 'POST').end()
})

export default router
