// src/routes/auth.js
import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { userHelpers } from '../database.js'

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this'

// Middleware to authenticate token
export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1]

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access token required' })
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    const user = await userHelpers.findUserById(decoded.userId)
    
    if (!user) {
      return res.status(403).json({ success: false, message: 'Invalid token' })
    }

    req.user = { id: user.id, username: user.username, email: user.email, name: user.name }
    next()
  } catch (error) {
    return res.status(403).json({ success: false, message: 'Invalid token' })
  }
}

// Register
router.post('/register', async (req, res) => {
  try {
    console.log('[/api/auth/register] request body:', req.body)
    const { email: rawEmail, password } = req.body
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''
    const rawUsername = (req.body && (req.body.username || req.body.name)) || ''
    const username = String(rawUsername || (email ? email.split('@')[0] : '')).trim()

    // Validation
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      })
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'Password must be at least 6 characters long' 
      })
    }

    // Check if user exists
    const existingUser = await userHelpers.findUserByEmail(email)
    
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'User with this email already exists' 
      })
    }

    // Hash password
    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(password, saltRounds)

    // Create user
    const userData = {
      username: username || (email ? email.split('@')[0] : ''),
      email,
      password: hashedPassword
    }

    const user = await userHelpers.createUser(userData)

    // Create token
    const token = jwt.sign(
      { userId: user.id }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    )

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: { 
        id: user.id, 
        username: user.username, 
        email: user.email 
      }
    })
  } catch (error) {
    console.error('Register error. Body:', req.body, 'Error:', error)
    res.status(500).json({ 
      success: false, 
      message: 'Server error during registration' 
    })
  }
})

// Signup (alias of register)
router.post('/signup', async (req, res) => {
  try {
    console.log('[/api/auth/signup] request body:', req.body)
    const { email: rawEmail, password } = req.body
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''
    const rawUsername = (req.body && (req.body.username || req.body.name)) || ''
    const username = String(rawUsername || (email ? email.split('@')[0] : '')).trim()

    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      })
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'Password must be at least 6 characters long' 
      })
    }

    const existingUser = await userHelpers.findUserByEmail(email)
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'User with this email already exists' 
      })
    }

    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(password, saltRounds)

    const userData = { 
      username: username || (email ? email.split('@')[0] : ''), 
      email, 
      password: hashedPassword 
    }
    const user = await userHelpers.createUser(userData)

    const token = jwt.sign(
      { userId: user.id }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    )

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: { 
        id: user.id, 
        username: user.username, 
        email: user.email 
      }
    })
  } catch (error) {
    console.error('Signup error. Body:', req.body, 'Error:', error)
    res.status(500).json({ 
      success: false, 
      message: 'Server error during registration' 
    })
  }
})

// Login
router.post('/login', async (req, res) => {
  try {
    console.log('[/api/auth/login] request body:', req.body)
    const { email: rawEmail, password } = req.body
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''

    // Validation
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      })
    }

    // Find user
    const user = await userHelpers.findUserByEmail(email)
    
    if (!user) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid email or password' 
      })
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password)
    
    if (!isValidPassword) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid email or password' 
      })
    }

    // Create token
    const token = jwt.sign(
      { userId: user.id }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    )

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { 
        id: user.id, 
        username: user.username, 
        email: user.email 
      }
    })
  } catch (error) {
    console.error('Login error. Body:', req.body, 'Error:', error)
    res.status(500).json({ 
      success: false, 
      message: 'Server error during login' 
    })
  }
})

// Verify token
router.get('/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Token is valid',
    user: req.user
  })
})

// Get current user profile
router.get('/profile', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  })
})

// Current user (explicit /users/me)
router.get('/users/me', authenticateToken, async (req, res) => {
  try {
    const user = await userHelpers.findUserById(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }
    return res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        phone: user.phone || '',
        country: user.country || '',
        balance: typeof user.balance === 'number' ? user.balance : 0
      }
    })
  } catch (error) {
    console.error('Get /users/me error:', error)
    return res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Update current user's username
router.put('/users/me', authenticateToken, async (req, res) => {
  try {
    const { username: rawUsername, phone: rawPhone, country: rawCountry, balance: rawBalance } = req.body || {}
    const username = rawUsername !== undefined ? String(rawUsername).trim() : undefined
    const phone = rawPhone !== undefined ? String(rawPhone).trim() : undefined
    const country = rawCountry !== undefined ? String(rawCountry).trim() : undefined
    const balance = rawBalance !== undefined ? Number(rawBalance) : undefined

    const updates = {}
    if (username !== undefined) {
      if (!username || username.length < 3) {
        return res.status(400).json({ success: false, message: 'Username must be at least 3 characters' })
      }
      updates.username = username
    }
    if (phone !== undefined) {
      updates.phone = phone
    }
    if (country !== undefined) {
      updates.country = country
    }
    if (balance !== undefined && Number.isFinite(balance)) {
      updates.balance = balance
    }

    const updated = await userHelpers.updateUser(req.user.id, updates)
    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }
    return res.json({
      success: true,
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        phone: updated.phone || '',
        country: updated.country || '',
        balance: typeof updated.balance === 'number' ? updated.balance : 0
      }
    })
  } catch (error) {
    console.error('PUT /users/me error:', error)
    return res.status(500).json({ success: false, message: 'Server error' })
  }
})

// Logout
router.post('/logout', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  })
})

// Get all users (admin only - for testing)
router.get('/users', authenticateToken, async (req, res) => {
  try {
    const users = await userHelpers.getAllUsers()
    const sanitizedUsers = users.map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt
    }))
    
    res.json({
      success: true,
      users: sanitizedUsers
    })
  } catch (error) {
    console.error('Get users error:', error)
    res.status(500).json({ 
      success: false, 
      message: 'Server error' 
    })
  }
})

export default router