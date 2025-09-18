// src/routes/notifications.js
import express from 'express'
import jwt from 'jsonwebtoken'
import { userHelpers } from '../database.js'

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this'

// In-memory notification store and SSE clients per user (for demo/dev)
const userIdToNotifications = new Map() // Map<string, Array<Notification>>
const userIdToClients = new Map() // Map<string, Set<Response>>

// Helper: ensure per-user structures exist
function ensureUserState(userId) {
  if (!userIdToNotifications.has(userId)) {
    userIdToNotifications.set(userId, [])
  }
  if (!userIdToClients.has(userId)) {
    userIdToClients.set(userId, new Set())
  }
}

// Helper: send SSE event
function sseSend(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}

// Helper: verify token (supports header or query for SSE)
async function resolveUserFromRequest(req) {
  try {
    let token = null
    const authHeader = req.headers['authorization']
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1]
    }
    if (!token && typeof req.query.token === 'string') {
      token = req.query.token
    }
    if (!token) return null
    const decoded = jwt.verify(token, JWT_SECRET)
    const user = await userHelpers.findUserById(decoded.userId)
    if (!user) return null
    return { id: user.id, username: user.username, email: user.email }
  } catch (_) {
    return null
  }
}

// GET /api/notifications (paginated)
// Query params: page (1+), limit (1-100), before (epoch ms) optional
router.get('/', async (req, res) => {
  try {
    const user = await resolveUserFromRequest(req)
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' })

    ensureUserState(user.id)
    const all = userIdToNotifications.get(user.id)

    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '20'), 10) || 20, 1), 100)
    const page = Math.max(parseInt(String(req.query.page || '1'), 10) || 1, 1)
    const beforeTs = req.query.before ? Number(req.query.before) : undefined

    let items = Array.isArray(all) ? [...all] : []
    // sort newest first
    items.sort((a, b) => b.timestamp - a.timestamp)
    if (Number.isFinite(beforeTs)) {
      items = items.filter(n => n.timestamp < beforeTs)
    }

    const start = (page - 1) * limit
    const paged = items.slice(start, start + limit)

    res.json({
      success: true,
      notifications: paged,
      page,
      limit,
      hasMore: start + limit < items.length,
      total: items.length
    })
  } catch (error) {
    console.error('GET /api/notifications error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// GET /api/notifications/stream (SSE per user)
router.get('/stream', async (req, res) => {
  try {
    const user = await resolveUserFromRequest(req)
    if (!user) return res.status(401).end()

    ensureUserState(user.id)

    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders?.()

    // Register client
    userIdToClients.get(user.id).add(res)

    // Initial welcome ping
    sseSend(res, { type: 'connected', userId: user.id, ts: Date.now() })

    req.on('close', () => {
      const set = userIdToClients.get(user.id)
      set?.delete(res)
      try { res.end() } catch (_) {}
    })
  } catch (error) {
    console.error('SSE /api/notifications/stream error:', error)
    try { res.end() } catch (_) {}
  }
})

// POST /api/notifications (create; demo/dev)
router.post('/', async (req, res) => {
  try {
    const user = await resolveUserFromRequest(req)
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' })

    ensureUserState(user.id)
    const payload = req.body || {}
    const notification = {
      id: String(payload.id || `n_${Date.now()}`),
      type: String(payload.type || 'system'),
      title: String(payload.title || 'Notification'),
      message: String(payload.message || ''),
      timestamp: Number(payload.timestamp || Date.now()),
      isRead: Boolean(payload.isRead || false),
      priority: String(payload.priority || 'low'),
      actionUrl: payload.actionUrl ? String(payload.actionUrl) : undefined,
    }

    const list = userIdToNotifications.get(user.id)
    list.push(notification)

    // Fan out to user SSE clients
    const clients = userIdToClients.get(user.id)
    if (clients && clients.size > 0) {
      for (const clientRes of clients) {
        sseSend(clientRes, { notification })
      }
    }

    res.status(201).json({ success: true, notification })
  } catch (error) {
    console.error('POST /api/notifications error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

export default router


