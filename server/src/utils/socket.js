const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Conversation = require('../models/Conversation');

/**
 * Set up Socket.IO event handlers.
 * Rooms:
 *   - owner:{userId}  — owner receives all their notifications
 *   - conversation:{conversationId} — both owner and visitor in the same chat
 */
function setupSocketIO(io) {
  // Auth middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const sessionId = socket.handshake.auth?.sessionId;

      // Owner authentication
      if (token) {
        let decoded;
        try {
          decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch {
          return next(new Error('Invalid token'));
        }
        const user = await User.findById(decoded.userId);
        if (!user) return next(new Error('User not found'));
        socket.userId = user._id.toString();
        socket.userType = 'owner';
      } else if (sessionId) {
        // Visitor session
        socket.sessionId = sessionId;
        socket.userType = 'visitor';
      } else {
        return next(new Error('Authentication required'));
      }

      next();
    } catch (err) {
      next(new Error('Socket auth error'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.userType} ${socket.userId || socket.sessionId}`);

    // Owner joins their personal notification room
    if (socket.userType === 'owner' && socket.userId) {
      socket.join(`owner:${socket.userId}`);
      console.log(`[Socket] Owner ${socket.userId} joined their room`);
    }

    /**
     * Join a specific conversation room (both owner and visitor).
     * Emits: joined_conversation
     */
    socket.on('join_conversation', async (conversationId) => {
      try {
        let conversation;

        if (socket.userType === 'owner') {
          conversation = await Conversation.findById(conversationId);
          if (!conversation) return socket.emit('error', { message: 'Conversation not found' });
          // Verify ownership
          const Endpoint = require('../models/Endpoint');
          const endpoint = await Endpoint.findById(conversation.endpoint);
          if (!endpoint || endpoint.owner.toString() !== socket.userId) {
            return socket.emit('error', { message: 'Not authorized' });
          }
        } else {
          // Visitor
          conversation = await Conversation.findOne({
            _id: conversationId,
            'visitor.sessionId': socket.sessionId,
          });
          if (!conversation) return socket.emit('error', { message: 'Conversation not found' });
        }

        socket.join(`conversation:${conversationId}`);
        socket.emit('joined_conversation', { conversationId });
        console.log(`[Socket] ${socket.userType} joined conversation:${conversationId}`);
      } catch (err) {
        socket.emit('error', { message: 'Failed to join conversation' });
      }
    });

    /**
     * Leave a conversation room.
     */
    socket.on('leave_conversation', (conversationId) => {
      socket.leave(`conversation:${conversationId}`);
    });

    /**
     * Typing indicators (only if socket has joined the room).
     */
    socket.on('typing', ({ conversationId }) => {
      if (!conversationId || !socket.rooms.has(`conversation:${conversationId}`)) return;
      socket.to(`conversation:${conversationId}`).emit('user_typing', {
        conversationId,
        senderType: socket.userType,
      });
    });

    socket.on('stop_typing', ({ conversationId }) => {
      if (!conversationId || !socket.rooms.has(`conversation:${conversationId}`)) return;
      socket.to(`conversation:${conversationId}`).emit('user_stop_typing', {
        conversationId,
        senderType: socket.userType,
      });
    });

    /**
     * Mark messages as read (verify ownership or visitor session).
     */
    socket.on('mark_read', async ({ conversationId }) => {
      try {
        if (!conversationId) return;
        if (socket.userType === 'owner') {
          const updated = await Conversation.findOneAndUpdate(
            { _id: conversationId, owner: socket.userId },
            { unreadCountOwner: 0 }
          );
          if (!updated) return;
        } else {
          const updated = await Conversation.findOneAndUpdate(
            { _id: conversationId, 'visitor.sessionId': socket.sessionId },
            { unreadCountVisitor: 0 }
          );
          if (!updated) return;
        }
        socket.to(`conversation:${conversationId}`).emit('messages_read', {
          conversationId,
          readerType: socket.userType,
        });
      } catch (err) {
        console.error('[Socket] mark_read error:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.userType} ${socket.userId || socket.sessionId}`);
    });
  });

  return io;
}

module.exports = { setupSocketIO };
