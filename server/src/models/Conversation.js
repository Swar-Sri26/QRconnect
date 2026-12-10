const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Visitor info (no account required)
    visitor: {
      // Ephemeral session ID stored in browser localStorage
      sessionId: { type: String, required: true, index: true },
      name: { type: String, required: true, trim: true, maxlength: 100 },
      // Optional: IP address for analytics (hashed for privacy)
      ipHash: { type: String, default: null },
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'blocked', 'expired'],
      default: 'active',
      index: true,
    },
    // For approval-required endpoints
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'declined'],
      default: 'approved',
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    unreadCountOwner: {
      type: Number,
      default: 0,
    },
    unreadCountVisitor: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

conversationSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

conversationSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

conversationSchema.index({ endpoint: 1, 'visitor.sessionId': 1, status: 1 });
conversationSchema.index({ owner: 1, lastActivity: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
