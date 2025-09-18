// src/server.js
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { initializeDatabase, userHelpers } from './database.js'
import authRoutes from './routes/auth.js'
import logisticsRoutes from './routes/logistics.js'
import financeRoutes from './routes/finance.js'
import notificationRoutes from './routes/notifications.js'
import marketRoutes from './routes/market.js'
import { authenticateToken } from './middleware/auth.js'

// Load environment variables
dotenv.config()

const app = express()
const PORT = process.env.PORT || 4000
const HOST = process.env.HOST || '0.0.0.0'

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8080',
  credentials: true
}))

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
  next()
})

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/logistics', logisticsRoutes)
app.use('/api/finance', financeRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/market', marketRoutes)

// Backward compatibility: redirect /api/transactions to /api/finance/transactions
app.get('/api/transactions', authenticateToken, async (req, res) => {
  try {
    const user = await userHelpers.findUserById(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    // Generate user-specific mock transactions
    const generateMockTransactions = (userId) => {
      const baseTransactions = [
        {
          id: `tx_${userId}_1`,
          type: 'deposit',
          account: 'Main Wallet',
          amount: 50000,
          usdValue: 50000,
          timestamp: Date.now() - 2 * 60 * 60 * 1000,
          status: 'completed',
          description: 'Wallet Deposit'
        },
        {
          id: `tx_${userId}_2`,
          type: 'payment',
          account: 'Main Wallet',
          amount: -15000,
          usdValue: 15000,
          timestamp: Date.now() - 4 * 60 * 60 * 1000,
          status: 'completed',
          description: 'Logistics Payment'
        },
        {
          id: `tx_${userId}_3`,
          type: 'transfer',
          account: 'Savings Wallet',
          amount: 25000,
          usdValue: 25000,
          timestamp: Date.now() - 24 * 60 * 60 * 1000,
          status: 'completed',
          description: 'Transfer to Savings'
        }
      ]
      return baseTransactions
    }

    const transactions = generateMockTransactions(req.user.id)
    
    res.json({ 
      success: true, 
      transactions,
      count: transactions.length
    })
  } catch (error) {
    console.error('GET /api/transactions error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is running',
    timestamp: new Date().toISOString()
  })
})

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Loftcoin Backend API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth/*'
    }
  })
})

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  })
})

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server Error:', error)
  res.status(500).json({
    success: false,
    message: 'Internal server error'
  })
})

// Start server
let server = null
async function startServer() {
  try {
    // Initialize database first
    console.log('Initializing database...')
    await initializeDatabase()
    console.log('✅ Database initialized successfully')
    
    server = app.listen(PORT, HOST, () => {
      console.log('🚀 Server started successfully!')
      console.log(`📍 Server listening on ${HOST}:${PORT}`)
      console.log(`🏥 Health check: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/api/health`)
      console.log(`🔐 Auth endpoints: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/api/auth/`)
      console.log('📊 Available endpoints:')
      console.log('  POST /api/auth/register')
      console.log('  POST /api/auth/signup')
      console.log('  POST /api/auth/login')
      console.log('  GET  /api/auth/verify')
      console.log('  GET  /api/auth/profile')
      console.log('  POST /api/auth/logout')
      console.log('  GET  /api/auth/users')
      console.log('  GET  /api/logistics/orders')
      console.log('  POST /api/logistics/orders')
      console.log('  PUT  /api/logistics/orders/:id')
      console.log('  POST /api/logistics/webhook')
    })

    // Handle server-level errors after startup
    server.on('error', (err) => {
      console.error('❌ Server encountered an error after startup:', err)
      try {
        server.close(() => {
          console.log('🔻 Server closed due to error')
          process.exit(1)
        })
      } catch (_) {
        process.exit(1)
      }
    })
  } catch (error) {
    console.error('❌ Failed to start server:', error)
    process.exit(1)
  }
}

// Handle graceful shutdown
const shutdown = (signal) => {
  console.log(`🛑 ${signal} received, shutting down gracefully`)
  try {
    if (server) {
      server.close(() => {
        console.log('✅ HTTP server closed')
        process.exit(0)
      })
      // Fallback in case close hangs
      setTimeout(() => {
        console.warn('⏱️ Force exiting after timeout')
        process.exit(1)
      }, 5000).unref()
    } else {
      process.exit(0)
    }
  } catch (err) {
    console.error('Error during shutdown:', err)
    process.exit(1)
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

// Catch unhandled errors to avoid silent crashes
process.on('unhandledRejection', (reason) => {
  console.error('🚨 Unhandled Promise Rejection:', reason)
})

process.on('uncaughtException', (err) => {
  console.error('🚨 Uncaught Exception:', err)
})

startServer()