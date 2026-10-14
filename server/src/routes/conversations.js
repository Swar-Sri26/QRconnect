const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Endpoint = require('../models/Endpoint');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const { upload, handleUploadError } = require('../middleware/upload');

/**
 * GET /api/conversations
 * List all conversations for the owner.
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { endpointId, status, search } = req.query;

    // Only show conversations for endpoints owned by this user
    const ownedEndpointIds = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const query = { endpoint: { $in: ownedEndpointIds } };
    if (endpointId) query.endpoint = endpointId;
    if (status) query.status = status;
    if (search) query['visitor.name'] = { $regex: search, $options: 'i' };

    const conversations = await Conversation.find(query)
      .populate('endpoint', 'name type expiresAt')
      .sort({ lastActivity: -1 });

    // Auto-expire
    const updates = [];
    for (const c of conversations) {
      if (c.expiresAt && new Date() > c.expiresAt && c.status === 'active') {
        c.status = 'expired';
        updates.push(c.save());
      }
    }
    if (updates.length) await Promise.all(updates);

    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/conversations/:id/messages
 * Get all messages for a conversation (owner view).
 */
router.get('/:id/messages', authenticate, async (req, res, next) => {
  try {
    const ownedEndpointIds = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      endpoint: { $in: ownedEndpointIds },
    }).populate('endpoint', 'name type expiresAt status');

    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });

    const messages = await Message.find({
      conversation: conversation._id,
      isDeleted: false,
    }).sort({ createdAt: 1 });

    // Mark messages as read (visitor messages)
    await Message.updateMany(
      { conversation: conversation._id, senderType: 'visitor', status: { $ne: 'read' } },
      { $set: { status: 'read' } }
    );

    // Reset unread count
    conversation.unreadCountOwner = 0;
    await conversation.save();

    res.json({ conversation, messages });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/conversations/:id/messages
 * Owner sends a text message to a visitor.
 */
router.post(
  '/:id/messages',
  authenticate,
  [body('text').trim().isLength({ min: 1, max: 5000 }).withMessage('Message text is required')],
  validate,
  async (req, res, next) => {
    try {
      const ownedEndpointIds = await Endpoint.find({ owner: req.user._id }).distinct('_id');

      const conversation = await Conversation.findOne({
        _id: req.params.id,
        endpoint: { $in: ownedEndpointIds },
        status: 'active',
      });
      if (!conversation) return res.status(404).json({ message: 'Conversation not found or not active.' });

      const message = new Message({
        conversation: conversation._id,
        endpoint: conversation.endpoint,
        senderType: 'owner',
        senderId: req.user._id,
        text: req.body.text.trim(),
      });
      await message.save();

      conversation.lastActivity = new Date();
      conversation.unreadCountVisitor += 1;
      await conversation.save();

      // Emit to the conversation room (visitor connected via socket)
      if (req.io) {
        req.io.to(`conversation:${conversation.id}`).emit('new_message', message.toJSON());
        req.io.to(`owner:${req.user._id.toString()}`).emit('new_message', {
          message: message.toJSON(),
          conversationId: conversation.id,
        });
      }

      res.status(201).json({ message: message.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/conversations/:id/messages/upload
 * Owner uploads a file to a conversation.
 */
router.post(
  '/:id/messages/upload',
  authenticate,
  upload.single('file'),
  handleUploadError,
  async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });

      const ownedEndpointIds = await Endpoint.find({ owner: req.user._id }).distinct('_id');

      const conversation = await Conversation.findOne({
        _id: req.params.id,
        endpoint: { $in: ownedEndpointIds },
        status: 'active',
      });
      if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });

      const f = req.file;
      const message = new Message({
        conversation: conversation._id,
        endpoint: conversation.endpoint,
        senderType: 'owner',
        senderId: req.user._id,
        file: {
          originalName: f.originalname,
          storedName: f.filename,
          mimeType: f.mimetype,
          size: f.size,
          url: `/uploads/${f.filename}`,
        },
      });
      await message.save();

      conversation.lastActivity = new Date();
      conversation.unreadCountVisitor += 1;
      await conversation.save();

      if (req.io) {
        req.io.to(`conversation:${conversation.id}`).emit('new_message', message.toJSON());
      }

      res.status(201).json({ message: message.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
