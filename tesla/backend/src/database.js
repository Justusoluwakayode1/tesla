/// src/database.js
import { Low } from 'lowdb'
import { JSONFile } from 'lowdb/node'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Define the database file path
const file = join(__dirname, '..', 'db.json')

// Create adapter
const adapter = new JSONFile(file)

// Create database instance with default data
const defaultData = {
  users: [],
  posts: [],
  sessions: [],
  orders: []
}

const db = new Low(adapter, defaultData)

async function ensureDefaults() {
  if (!db.data) {
    db.data = { ...defaultData }
  }
  if (!Array.isArray(db.data.users)) db.data.users = []
  if (!Array.isArray(db.data.posts)) db.data.posts = []
  if (!Array.isArray(db.data.sessions)) db.data.sessions = []
  if (!Array.isArray(db.data.orders)) db.data.orders = []
}

// Initialize the database
export async function initializeDatabase() {
  try {
    await db.read()
    await ensureDefaults()
    await db.write()
  } catch (error) {
    // Handle corrupt or missing file by resetting to defaults
    console.error('LowDB initialization error, resetting to defaults:', error)
    db.data = { ...defaultData }
    await db.write()
  }
}

// User helper functions
export const userHelpers = {
  // Get all users
  async getAllUsers() {
    await db.read()
    await ensureDefaults()
    return db.data.users
  },

  // Find user by email
  async findUserByEmail(email) {
    await db.read()
    await ensureDefaults()
    return db.data.users.find(user => user.email === email)
  },

  // Find user by id
  async findUserById(id) {
    await db.read()
    await ensureDefaults()
    return db.data.users.find(user => user.id === id)
  },

  // Create new user
  async createUser(userData) {
    await db.read()
    await ensureDefaults()
    const newUser = {
      id: Date.now().toString(),
      ...userData,
      createdAt: new Date().toISOString()
    }
    db.data.users.push(newUser)
    await db.write()
    return newUser
  },

  // Update user
  async updateUser(id, updates) {
    await db.read()
    await ensureDefaults()
    const userIndex = db.data.users.findIndex(user => user.id === id)
    if (userIndex !== -1) {
      db.data.users[userIndex] = { ...db.data.users[userIndex], ...updates }
      await db.write()
      return db.data.users[userIndex]
    }
    return null
  },

  // Delete user
  async deleteUser(id) {
    await db.read()
    await ensureDefaults()
    const userIndex = db.data.users.findIndex(user => user.id === id)
    if (userIndex !== -1) {
      const deletedUser = db.data.users.splice(userIndex, 1)[0]
      await db.write()
      return deletedUser
    }
    return null
  }
}

// Order helper functions
export const orderHelpers = {
  async getOrdersByUser(userId) {
    await db.read()
    await ensureDefaults()
    return db.data.orders.filter(o => o.userId === userId)
  },
  async createOrder(userId, order) {
    await db.read()
    await ensureDefaults()
    const newOrder = {
      id: Date.now().toString(),
      userId,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...order,
    }
    db.data.orders.push(newOrder)
    await db.write()
    return newOrder
  },
  async updateOrder(userId, orderId, updates) {
    await db.read()
    await ensureDefaults()
    const idx = db.data.orders.findIndex(o => o.id === orderId && o.userId === userId)
    if (idx === -1) return null
    db.data.orders[idx] = { ...db.data.orders[idx], ...updates, updatedAt: new Date().toISOString() }
    await db.write()
    return db.data.orders[idx]
  }
}

export default db