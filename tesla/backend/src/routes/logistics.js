import express from 'express'
import { authenticateToken } from './auth.js'
import { orderHelpers } from '../database.js'

const router = express.Router()

// List current user's orders
router.get('/orders', authenticateToken, async (req, res) => {
  try {
    const orders = await orderHelpers.getOrdersByUser(req.user.id)
    res.json({ success: true, orders })
  } catch (error) {
    console.error('GET /orders error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Create a new order
router.post('/orders', authenticateToken, async (req, res) => {
  try {
    const { pickup, dropoff, parcelType, weightKg, notes } = req.body || {}
    if (!pickup || !dropoff) {
      return res.status(400).json({ success: false, message: 'pickup and dropoff are required' })
    }
    const order = await orderHelpers.createOrder(req.user.id, { pickup, dropoff, parcelType, weightKg, notes })
    res.status(201).json({ success: true, order })
  } catch (error) {
    console.error('POST /orders error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Update order status/details
router.put('/orders/:id', authenticateToken, async (req, res) => {
  try {
    const updated = await orderHelpers.updateOrder(req.user.id, req.params.id, req.body || {})
    if (!updated) return res.status(404).json({ success: false, message: 'Order not found' })
    res.json({ success: true, order: updated })
  } catch (error) {
    console.error('PUT /orders/:id error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// n8n webhook relay endpoint (public)
router.post('/webhook', async (req, res) => {
  try {
    // In a real setup, forward payload to n8n or process accordingly
    console.log('[logistics webhook] payload:', req.body)
    res.json({ success: true })
  } catch (error) {
    console.error('POST /webhook error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

export default router



