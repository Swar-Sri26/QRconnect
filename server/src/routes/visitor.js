const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const User = require('../models/User');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const { validate } = require('../middleware/errorHandler');
const { upload, handleUploadError, UPLOAD_DIR, cleanupUploadedFiles } = require('../middleware/upload');
const path = require('path');

const connectLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many connection attempts. Please try again later.' },
});

/**
 * GET /api/visitor/endpoint/:token
 * Public route: get endpoint info by QR token (for visitor landing page).
 * Increments scan count.
 */
router.get('/endpoint/:token', async (req, res, next) => {
  try {
    const endpoint = await Endpoint.findOne({ token: req.params.token }).populate('owner', 'name username avatarUrl');
    if (!endpoint) return res.status(404).json({ message: 'Endpoint not found or link is invalid.' });

    // Auto-expire check
    if (endpoint.expiresAt && new Date() > endpoint.expiresAt) {
      if (endpoint.status === 'active') {
        endpoint.status = 'expired';
        await endpoint.save();
      }
    }

    if (endpoint.status === 'disabled') {
      return res.status(403).json({ message: 'This endpoint has been disabled by its owner.' });
    }
    if (endpoint.status === 'expired') {
      return res.status(410).json({ message: 'This endpoint has expired and is no longer accepting connections.' });
    }
    if (endpoint.accessControl?.isPublic === false) {
      return res.status(403).json({ message: 'This endpoint is currently private.' });
    }

    // Increment scan count and log scan event
    await Promise.all([
      Endpoint.findByIdAndUpdate(endpoint._id, { $inc: { 'stats.scans': 1 } }),
      AnalyticsEvent.create({ owner: endpoint.owner, endpoint: endpoint._id, type: 'scan' }).catch(() => {}),
    ]);

    // Return safe public info
    res.json({
      endpoint: {
        id: endpoint.id,
        name: endpoint.name,
        type: endpoint.type,
        status: endpoint.status,
        expiresAt: endpoint.expiresAt,
        retentionDays: endpoint.retentionDays,
        requiresPassword: endpoint.accessControl.requiresPassword,
        requiresApproval: endpoint.accessControl.requiresApproval,
        owner: endpoint.owner,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/visitor/connect
 * Visitor initiates a connection/conversation with an endpoint.
 * Body: { token, visitorName, password? }
 */
router.post(
  '/connect',
  connectLimiter,
  [
    body('token').trim().notEmpty().withMessage('Token is required'),
    body('visitorName').trim().isLength({ min: 1, max: 100 }).withMessage('Visitor name is required (max 100 chars)'),
    body('password').optional().isString(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { token, visitorName, password } = req.body;

      // Generate or reuse a session ID stored client-side
      const sessionId = req.headers['x-session-id'] || crypto.randomBytes(16).toString('hex');

      const endpoint = await Endpoint.findOne({ token, status: 'active' }).select('+accessControl.password');
      if (!endpoint) {
        return res.status(404).json({ message: 'Endpoint not found or is no longer active.' });
      }
      if (endpoint.accessControl?.isPublic === false) {
        return res.status(403).json({ message: 'This endpoint is currently private.' });
      }

      // Auto-expire check
      if (endpoint.expiresAt && new Date() > endpoint.expiresAt) {
        endpoint.status = 'expired';
        await endpoint.save();
        return res.status(410).json({ message: 'This endpoint has expired.' });
      }

      // Password check
      if (endpoint.accessControl.requiresPassword) {
        if (!password) {
          return res.status(403).json({ message: 'This endpoint requires a password.', requiresPassword: true });
        }
        if (!endpoint.accessControl.password) {
          return res.status(403).json({ message: 'Endpoint password is not configured. Contact owner.' });
        }
        const valid = await bcrypt.compare(password, endpoint.accessControl.password);
        if (!valid) {
          return res.status(403).json({ message: 'Incorrect password.' });
        }
      }

      // File drop: no conversation needed, just return sessionId and endpoint info
      if (endpoint.type === 'file_drop') {
        await Endpoint.findByIdAndUpdate(endpoint._id, { $inc: { 'stats.uniqueVisitors': 1 } });
        return res.status(200).json({
          sessionId,
          endpointId: endpoint.id,
          type: 'file_drop',
          message: 'Ready to upload files.',
        });
      }

      // Check for existing active conversation from this session
      let conversation = await Conversation.findOne({
        endpoint: endpoint._id,
        'visitor.sessionId': sessionId,
        status: { $in: ['active', 'pending'] },
      });

      if (!conversation) {
        const approvalStatus = endpoint.accessControl.requiresApproval ? 'pending' : 'approved';
        const status = endpoint.accessControl.requiresApproval ? 'pending' : 'active';

        // Compute expiry for this conversation (matches endpoint expiry)
        const expiresAt = endpoint.expiresAt || null;

        conversation = new Conversation({
          endpoint: endpoint._id,
          owner: endpoint.owner,
          visitor: {
            sessionId,
            name: visitorName,
            ipHash: req.ip ? crypto.createHash('sha256').update(req.ip).digest('hex') : null,
          },
          status,
          approvalStatus,
          expiresAt,
        });
        await conversation.save();

        // Update stats
        await Endpoint.findByIdAndUpdate(endpoint._id, {
          $inc: {
            'stats.uniqueVisitors': 1,
            'stats.activeChats': status === 'active' ? 1 : 0,
          },
        });

        // Notify owner via socket (handled in socket module)
        if (req.io) {
          req.io.to(`owner:${endpoint.owner.toString()}`).emit('new_conversation', {
            conversation: conversation.toJSON(),
            endpointName: endpoint.name,
          });
        }
      }

      res.status(201).json({
        sessionId,
        conversation: conversation.toJSON(),
        requiresApproval: conversation.approvalStatus === 'pending',
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/visitor/conversation/:conversationId
 * Get conversation details and messages.
 * Requires x-session-id header matching the conversation's visitor.
 */
router.get('/conversation/:conversationId', async (req, res, next) => {
  try {
    const sessionId = req.headers['x-session-id'];
    if (!sessionId) return res.status(401).json({ message: 'Session ID required.' });

    const conversation = await Conversation.findOne({
      _id: req.params.conversationId,
      'visitor.sessionId': sessionId,
    }).populate('endpoint', 'name type expiresAt status');

    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });

    // Auto-expire check
    if (conversation.expiresAt && new Date() > conversation.expiresAt && conversation.status === 'active') {
      conversation.status = 'expired';
      await conversation.save();
    }

    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 });

    res.json({ conversation, messages });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/visitor/message
 * Visitor sends a message.
 * Body: { conversationId, text }
 * Headers: x-session-id
 */
router.post(
  '/message',
  [
    body('conversationId').notEmpty(),
    body('text').optional().trim().isLength({ max: 5000 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const sessionId = req.headers['x-session-id'];
      if (!sessionId) return res.status(401).json({ message: 'Session ID required.' });

      const { conversationId, text } = req.body;

      const conversation = await Conversation.findOne({
        _id: conversationId,
        'visitor.sessionId': sessionId,
        status: 'active',
      });
      if (!conversation) {
        return res.status(404).json({ message: 'Conversation not found or not active.' });
      }

      if (!text?.trim()) {
        return res.status(400).json({ message: 'Message text is required.' });
      }

      const message = new Message({
        conversation: conversation._id,
        endpoint: conversation.endpoint,
        senderType: 'visitor',
        senderSessionId: sessionId,
        text: text.trim(),
      });
      await message.save();

      // Update conversation activity + owner unread
      conversation.lastActivity = new Date();
      conversation.unreadCountOwner += 1;
      await conversation.save();

      // Emit to owner via socket
      if (req.io) {
        req.io.to(`owner:${conversation.owner.toString()}`).emit('new_message', {
          message: message.toJSON(),
          conversationId: conversation.id,
        });
        req.io.to(`conversation:${conversation.id}`).emit('new_message', message.toJSON());
      }

      res.status(201).json({ message: message.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/visitor/upload
 * Visitor uploads files to a file_drop endpoint.
 * Headers: x-session-id, x-visitor-name
 * Body (multipart): endpointToken, files[]
 */
router.post(
  '/upload',
  upload.array('files', 10),
  handleUploadError,
  async (req, res, next) => {
    try {
      const savedFiles = [];
      let totalSize = 0;

      const sessionId = req.headers['x-session-id'];
      const visitorName = req.headers['x-visitor-name'] || 'Anonymous';
      if (!sessionId) {
        cleanupUploadedFiles(req);
        return res.status(401).json({ message: 'Session ID required.' });
      }

      const { endpointToken, password } = req.body;
      if (!endpointToken) {
        cleanupUploadedFiles(req);
        return res.status(400).json({ message: 'endpointToken is required.' });
      }
      if (!req.files || req.files.length === 0) return res.status(400).json({ message: 'No files uploaded.' });

      const endpoint = await Endpoint.findOne({ token: endpointToken, status: 'active' }).select('+accessControl.password');
      if (!endpoint) {
        cleanupUploadedFiles(req);
        return res.status(404).json({ message: 'Endpoint not found or inactive.' });
      }
      if (endpoint.accessControl?.isPublic === false) {
        cleanupUploadedFiles(req);
        return res.status(403).json({ message: 'This endpoint is currently private.' });
      }

      // Auto-expire check
      if (endpoint.expiresAt && new Date() > endpoint.expiresAt) {
        endpoint.status = 'expired';
        await endpoint.save();
        cleanupUploadedFiles(req);
        return res.status(410).json({ message: 'This endpoint has expired.' });
      }

      if (endpoint.accessControl?.requiresPassword) {
        if (!password) {
          cleanupUploadedFiles(req);
          return res.status(403).json({ message: 'This endpoint requires a password.', requiresPassword: true });
        }
        if (!endpoint.accessControl.password) {
          cleanupUploadedFiles(req);
          return res.status(403).json({ message: 'Endpoint password is not configured. Contact owner.' });
        }
        const valid = await bcrypt.compare(password, endpoint.accessControl.password);
        if (!valid) {
          cleanupUploadedFiles(req);
          return res.status(403).json({ message: 'Incorrect password.' });
        }
      }

      const incomingSize = req.files.reduce((sum, f) => sum + (f.size || 0), 0);
      const owner = await User.findById(endpoint.owner).select('storageUsedBytes storageMaxBytes');
      if (owner && (owner.storageUsedBytes || 0) + incomingSize > (owner.storageMaxBytes || 5 * 1024 * 1024 * 1024)) {
        cleanupUploadedFiles(req);
        return res.status(413).json({ message: 'Owner storage quota exceeded.' });
      }

      for (const f of req.files) {
        const fileDoc = new File({
          endpoint: endpoint._id,
          owner: endpoint.owner,
          uploader: { sessionId, name: visitorName },
          originalName: f.originalname,
          storedName: f.filename,
          mimeType: f.mimetype,
          size: f.size,
          url: `/uploads/${f.filename}`,
        });
        await fileDoc.save();
        savedFiles.push(fileDoc.toJSON());
        totalSize += f.size;
      }

      // Update endpoint stats and owner storage
      await Promise.all([
        Endpoint.findByIdAndUpdate(endpoint._id, {
          $inc: { 'stats.filesCount': req.files.length },
        }),
        User.findByIdAndUpdate(endpoint.owner, {
          $inc: { storageUsedBytes: totalSize },
        }),
      ]);

      // Notify owner
      if (req.io) {
        req.io.to(`owner:${endpoint.owner.toString()}`).emit('files_uploaded', {
          endpointId: endpoint.id,
          endpointName: endpoint.name,
          files: savedFiles,
          uploaderName: visitorName,
        });
      }

      res.status(201).json({ files: savedFiles, message: `${savedFiles.length} file(s) uploaded successfully.` });
    } catch (err) {
      cleanupUploadedFiles(req);
      next(err);
    }
  }
);

/**
 * POST /api/visitor/message/upload
 * Visitor uploads a file as part of a chat conversation.
 * Headers: x-session-id
 * Body (multipart): conversationId, file
 */
router.post(
  '/message/upload',
  upload.single('file'),
  handleUploadError,
  async (req, res, next) => {
    try {
      const sessionId = req.headers['x-session-id'];
      if (!sessionId) {
        cleanupUploadedFiles(req);
        return res.status(401).json({ message: 'Session ID required.' });
      }
      if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });

      const { conversationId } = req.body;
      if (!conversationId) {
        cleanupUploadedFiles(req);
        return res.status(400).json({ message: 'conversationId required.' });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        'visitor.sessionId': sessionId,
        status: 'active',
      });
      if (!conversation) {
        cleanupUploadedFiles(req);
        return res.status(404).json({ message: 'Conversation not found.' });
      }

      const f = req.file;
      const owner = await User.findById(conversation.owner).select('storageUsedBytes storageMaxBytes');
      if (owner && (owner.storageUsedBytes || 0) + f.size > (owner.storageMaxBytes || 5 * 1024 * 1024 * 1024)) {
        cleanupUploadedFiles(req);
        return res.status(413).json({ message: 'Owner storage quota exceeded.' });
      }

      const message = new Message({
        conversation: conversation._id,
        endpoint: conversation.endpoint,
        senderType: 'visitor',
        senderSessionId: sessionId,
        file: {
          originalName: f.originalname,
          storedName: f.filename,
          mimeType: f.mimetype,
          size: f.size,
          url: `/uploads/${f.filename}`,
        },
      });
      await message.save();

      await User.findByIdAndUpdate(conversation.owner, { $inc: { storageUsedBytes: f.size } });

      conversation.lastActivity = new Date();
      conversation.unreadCountOwner += 1;
      await conversation.save();

      if (req.io) {
        req.io.to(`owner:${conversation.owner.toString()}`).emit('new_message', {
          message: message.toJSON(),
          conversationId: conversation.id,
        });
        req.io.to(`conversation:${conversation.id}`).emit('new_message', message.toJSON());
      }

      res.status(201).json({ message: message.toJSON() });
    } catch (err) {
      cleanupUploadedFiles(req);
      next(err);
    }
  }
);

/**
 * GET /api/visitor/conversation/:conversationId/messages/:messageId/file
 * Session-authenticated attachment download for visitor.
 */
router.get('/conversation/:conversationId/messages/:messageId/file', async (req, res, next) => {
  try {
    const sessionId = req.headers['x-session-id'] || req.query.sessionId;
    if (!sessionId) return res.status(401).json({ message: 'Session ID required.' });

    const conversation = await Conversation.findOne({
      _id: req.params.conversationId,
      'visitor.sessionId': String(sessionId),
    });
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });

    const message = await Message.findOne({
      _id: req.params.messageId,
      conversation: conversation._id,
      isDeleted: false,
    });
    if (!message || !message.file?.storedName) {
      return res.status(404).json({ message: 'Attachment not found.' });
    }

    const filePath = path.join(UPLOAD_DIR, message.file.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File no longer available on disk.' });
    }

    res.download(filePath, message.file.originalName);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
