
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const { UPLOAD_DIR } = require('../middleware/upload');
const { validate } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');

const authLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10', 10),
  message: {
    message: 'Too many authentication attempts. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

function generateToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(
    { userId: user._id.toString(), tokenVersion: user.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function handleDuplicateKey(err, res) {
  if (err.code !== 11000) return false;

  const field = Object.keys(err.keyPattern || err.keyValue || {})[0];

  if (field === 'username') {
    res.status(409).json({ message: 'Username is already taken.' });
  } else if (field === 'phone') {
    res.status(409).json({
      message: 'This phone number is already registered.',
    });
  } else {
    // Do not silently hide unexpected legacy database indexes.
    res.status(409).json({
      message: 'A database uniqueness conflict occurred. Please contact support.',
    });
  }

  return true;
}

// POST /api/auth/register
router.post(
  '/register',
  authLimiter,
  [
    body('name')
      .isString()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be 2–100 characters.'),

    body('username')
      .isString()
      .trim()
      .toLowerCase()
      .isLength({ min: 3, max: 30 })
      .matches(/^[a-z0-9_]+$/)
      .withMessage(
        'Username must be 3–30 characters using letters, numbers, or underscores.'
      ),

    body('phone')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Phone number is required.'),

    body('password')
      .isString()
      .isLength({ min: 6, max: 128 })
      .withMessage('Password must be between 6 and 128 characters.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const name = req.body.name.trim();
      const username = req.body.username.trim().toLowerCase();
      const phone = req.body.phone.trim();
      const password = req.body.password;

      const existing = await User.findOne({
        $or: [{ username }, { phone }],
      }).select('username phone');

      if (existing) {
        if (existing.username === username) {
          return res.status(409).json({
            message: 'Username is already taken.',
          });
        }

        return res.status(409).json({
          message: 'This phone number is already registered.',
        });
      }

      const user = await User.create({
        name,
        username,
        phone,
        passwordHash: password,
      });

      const token = generateToken(user);

      return res.status(201).json({
        message: 'Registration successful.',
        token,
        user: user.toJSON(),
      });
    } catch (err) {
      if (handleDuplicateKey(err, res)) return;
      next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  authLimiter,
  [
    body('phone')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Phone number is required.'),

    body('password')
      .isString()
      .notEmpty()
      .withMessage('Password is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const phone = req.body.phone.trim();
      const password = req.body.password;

      const user = await User.findOne({
        phone,
        isActive: true,
      }).select('+passwordHash');

      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({
          message: 'Invalid phone number or password.',
        });
      }

      const token = generateToken(user);

      return res.status(200).json({
        message: 'Login successful.',
        token,
        user: user.toJSON(),
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/auth/me
router.patch(
  '/me',
  authenticate,
  [
    body('name')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be 2–100 characters.'),

    body('username')
      .optional()
      .isString()
      .trim()
      .toLowerCase()
      .isLength({ min: 3, max: 30 })
      .matches(/^[a-z0-9_]+$/)
      .withMessage('Invalid username.'),

    body('notificationPreferences').optional().isObject(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const updates = {};

      if (req.body.name !== undefined) {
        updates.name = req.body.name.trim();
      }

      if (req.body.username !== undefined) {
        const username = req.body.username.trim().toLowerCase();

        const existing = await User.findOne({
          username,
          _id: { $ne: req.user._id },
        });

        if (existing) {
          return res.status(409).json({
            message: 'Username is already taken.',
          });
        }

        updates.username = username;
      }

      if (req.body.notificationPreferences) {
        const prefs = req.body.notificationPreferences;
        for (const key of ['connectionRequests', 'newMessages', 'fileUploads', 'expirationWarnings']) {
          if (typeof prefs[key] === 'boolean') {
            updates[`notificationPreferences.${key}`] = prefs[key];
          }
        }
      }

      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      return res.json({ user });
    } catch (err) {
      if (handleDuplicateKey(err, res)) return;
      next(err);
    }
  }
);

// POST /api/auth/logout-all
router.post('/logout-all', authenticate, async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { tokenVersion: 1 } },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const token = generateToken(user);
    return res.json({ message: 'Signed out from all other devices.', token });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/me
router.delete('/me', authenticate, async (req, res, next) => {
  try {
    const ownedEndpointIds = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const [dropFiles, msgFiles] = await Promise.all([
      File.find({ endpoint: { $in: ownedEndpointIds } }).select('storedName'),
      Message.find({ endpoint: { $in: ownedEndpointIds }, 'file.storedName': { $exists: true } }).select('file.storedName'),
    ]);

    for (const f of dropFiles) {
      const p = path.join(UPLOAD_DIR, f.storedName);
      if (fs.existsSync(p)) try { fs.unlinkSync(p); } catch (_) {}
    }
    for (const m of msgFiles) {
      if (m.file?.storedName) {
        const p = path.join(UPLOAD_DIR, m.file.storedName);
        if (fs.existsSync(p)) try { fs.unlinkSync(p); } catch (_) {}
      }
    }

    await Promise.all([
      File.deleteMany({ endpoint: { $in: ownedEndpointIds } }),
      Message.deleteMany({ endpoint: { $in: ownedEndpointIds } }),
      Conversation.deleteMany({ endpoint: { $in: ownedEndpointIds } }),
      Endpoint.deleteMany({ owner: req.user._id }),
      User.findByIdAndDelete(req.user._id),
    ]);

    return res.json({ message: 'Account and all associated data deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
