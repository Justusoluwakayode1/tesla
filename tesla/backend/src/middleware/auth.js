// src/middleware/auth.js
import jwt from 'jsonwebtoken'

export function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization']
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Missing authorization token' })
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      return res.status(401).json({ success: false, message: 'Missing authorization token' })
    }

    const secret = process.env.JWT_SECRET
    if (!secret) {
      // Failing fast if server misconfiguration
      return res.status(500).json({ success: false, message: 'Server configuration error' })
    }

    jwt.verify(token, secret, (err, decoded) => {
      if (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' })
      }
      req.user = decoded
      next()
    })
  } catch (error) {
    return res.status(403).json({ success: false, message: 'Token verification failed' })
  }
}


