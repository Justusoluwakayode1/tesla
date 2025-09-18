import express from 'express'
import { authenticateToken } from './auth.js'
import { userHelpers } from '../database.js'

const router = express.Router()

// Mock transaction data - in production, this would come from a transactions table
const generateMockTransactions = (userId) => {
  const baseTransactions = [
    {
      id: `tx_${userId}_1`,
      type: 'deposit',
      account: 'Main Wallet',
      amount: 50000,
      usdValue: 50000,
      timestamp: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
      status: 'completed',
      description: 'Wallet Deposit'
    },
    {
      id: `tx_${userId}_2`,
      type: 'payment',
      account: 'Main Wallet',
      amount: -15000,
      usdValue: 15000,
      timestamp: Date.now() - 4 * 60 * 60 * 1000, // 4 hours ago
      status: 'completed',
      description: 'Logistics Payment'
    },
    {
      id: `tx_${userId}_3`,
      type: 'transfer',
      account: 'Savings Wallet',
      amount: 25000,
      usdValue: 25000,
      timestamp: Date.now() - 24 * 60 * 60 * 1000, // 1 day ago
      status: 'completed',
      description: 'Transfer to Savings'
    }
  ]
  
  return baseTransactions
}

// Get user's transactions
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    // Verify user exists
    const user = await userHelpers.findUserById(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    // Generate user-specific mock transactions
    const transactions = generateMockTransactions(req.user.id)
    
    res.json({ 
      success: true, 
      transactions,
      count: transactions.length
    })
  } catch (error) {
    console.error('GET /finance/transactions error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Get user's wallet balance
router.get('/balance', authenticateToken, async (req, res) => {
  try {
    const user = await userHelpers.findUserById(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    res.json({ 
      success: true, 
      balance: user.balance || 0,
      currency: 'NGN'
    })
  } catch (error) {
    console.error('GET /finance/balance error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

export default router

