import express from 'express'
import { LRUCache } from 'lru-cache'
import { fetchGlobalQuote, fetchIntraday } from '../lib/providers/alphaVantage.js'

const router = express.Router()

const cache = new LRUCache({ max: 100, ttl: 5 * 1000 }) // 5s cache for quote
const clients = new Set()

async function getQuote(symbol) {
  const key = `quote:${symbol}`
  const hit = cache.get(key)
  if (hit) return hit
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY
  if (!apiKey) throw new Error('Missing ALPHA_VANTAGE_API_KEY')
  const data = await fetchGlobalQuote(symbol, apiKey)
  cache.set(key, data)
  return data
}

async function getIntraday(symbol) {
  const key = `intraday:${symbol}`
  const hit = cache.get(key)
  if (hit) return hit
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY
  if (!apiKey) throw new Error('Missing ALPHA_VANTAGE_API_KEY')
  const data = await fetchIntraday(symbol, apiKey, '1min', 'compact')
  cache.set(key, data, { ttl: 30 * 1000 }) // 30s cache
  return data
}

router.get('/price', async (req, res) => {
  try {
    const symbol = (req.query.symbol || 'TSLA').toString().toUpperCase()
    const q = await getQuote(symbol)
    res.json({ success: true, ...q })
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || 'Quote error' })
  }
})

router.get('/intraday', async (req, res) => {
  try {
    const symbol = (req.query.symbol || 'TSLA').toString().toUpperCase()
    const data = await getIntraday(symbol)
    res.json({ success: true, symbol, points: data })
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || 'Intraday error' })
  }
})

// SSE stream using polled real provider data
let streamTimer = null
router.get('/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()

  const symbol = (req.query.symbol || 'TSLA').toString().toUpperCase()
  clients.add(res)

  try {
    const snapshot = await getQuote(symbol)
    res.write(`data: ${JSON.stringify(snapshot)}\n\n`)
  } catch (_) {}

  if (!streamTimer) {
    streamTimer = setInterval(async () => {
      try {
        const snapshot = await getQuote(symbol)
        for (const client of clients) {
          try { client.write(`data: ${JSON.stringify(snapshot)}\n\n`) } catch (_) {}
        }
      } catch (_) {}
    }, 3000) // poll every 3s
  }

  req.on('close', () => {
    clients.delete(res)
    try { res.end() } catch (_) {}
    if (clients.size === 0 && streamTimer) {
      clearInterval(streamTimer)
      streamTimer = null
    }
  })
})

export default router


