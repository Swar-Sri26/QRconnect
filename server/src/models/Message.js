const mongoose = require('mongoose');

const fileAttachmentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }, // bytes
    url: { type: String, required: true }, // relative path served by express
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    // 'owner' = the endpoint owner, 'visitor' = anonymous visitor
    senderType: {
      type: String,
      enum: ['owner', 'visitor'],
      required: true,
    },
    // For owner messages, store the user id
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // For visitor messages, store session id
    senderSessionId: {
      type: String,
      default: null,
    },
    text: {
      type: String,
      default: null,
      maxlength: [5000, 'Message cannot exceed 5000 characters'],
    },
    file: {
      type: fileAttachmentSchema,
      default: null,
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read'],
      default: 'sent',
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

messageSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

messageSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

messageSchema.index({ conversation: 1, isDeleted: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
