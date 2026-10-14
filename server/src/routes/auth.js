const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { validate } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10'),
  message: { message: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * POST /api/auth/register
 * Create a new account with name, username, phone, password.
 */
router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
    body('username')
      .trim()
      .isLength({ min: 3, max: 30 })
      .matches(/^[a-z0-9_]+$/)
      .withMessage('Username: 3–30 chars, lowercase letters, numbers, underscores only'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, username, phone, password } = req.body;

      // Check duplicates
      const existing = await User.findOne({
        $or: [{ username: username.toLowerCase() }, { phone }],
      });
      if (existing) {
        const field = existing.phone === phone ? 'phone' : 'username';
        return res.status(409).json({ message: `This ${field} is already registered.` });
      }

      const user = new User({
        name,
        username: username.toLowerCase(),
        phone,
        passwordHash: password, // will be hashed by pre-save hook
      });
      await user.save();

      const token = generateToken(user._id);
      res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/auth/login
 * Authenticate with phone + password.
 */
router.post(
  '/login',
  authLimiter,
  [
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { phone, password } = req.body;

      const user = await User.findOne({ phone, isActive: true }).select('+passwordHash');
      if (!user) {
        return res.status(401).json({ message: 'Invalid phone number or password.' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid phone number or password.' });
      }

      const token = generateToken(user._id);

      // Remove passwordHash from response
      const userObj = user.toJSON();
      res.json({ token, user: userObj });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/auth/me
 * Get the currently logged in user.
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

/**
 * PATCH /api/auth/me
 * Update profile (name, username).
 */
router.patch(
  '/me',
  authenticate,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 30 })
      .matches(/^[a-z0-9_]+$/)
      .withMessage('Username: 3–30 chars, lowercase letters, numbers, underscores only'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, username } = req.body;
      const updates = {};
      if (name) updates.name = name;
      if (username) {
        // Check uniqueness
        const existing = await User.findOne({ username: username.toLowerCase(), _id: { $ne: req.user._id } });
        if (existing) return res.status(409).json({ message: 'Username already taken.' });
        updates.username = username.toLowerCase();
      }
      const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
