const mongoose = require('mongoose');

/**
 * Standalone File model for file_drop endpoints.
 * Files uploaded without a conversation context are stored here.
 */
const fileSchema = new mongoose.Schema(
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
    },
    // Uploader info (anonymous)
    uploader: {
      sessionId: { type: String, required: true },
      name: { type: String, required: true },
    },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }, // bytes
    url: { type: String, required: true },
    // Whether the owner has downloaded it
    isDownloaded: { type: Boolean, default: false },
    // Whether it's been cleaned up from disk
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

fileSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

fileSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

fileSchema.index({ owner: 1, isDeleted: 1, createdAt: -1 });

module.exports = mongoose.model('File', fileSchema);
