const mongoose = require('mongoose');
const crypto = require('crypto');

const endpointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Endpoint name is required'],
      trim: true,
      minlength: [1, 'Name must be at least 1 character'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    type: {
      type: String,
      required: true,
      enum: ['permanent', 'temporary', 'file_drop'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Unique random token used in QR URLs: /t/:token
    token: {
      type: String,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'disabled', 'expired'],
      default: 'active',
      index: true,
    },
    // Expiry settings (for temporary / file_drop)
    retentionDays: {
      type: Number,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },

    // Access control
    accessControl: {
      isPublic: { type: Boolean, default: true },
      requiresPassword: { type: Boolean, default: false },
      password: { type: String, select: false, default: null },
      requiresApproval: { type: Boolean, default: false },
    },

    // Statistics (denormalized counters for fast reads)
    stats: {
      scans: { type: Number, default: 0 },
      uniqueVisitors: { type: Number, default: 0 },
      activeChats: { type: Number, default: 0 },
      filesCount: { type: Number, default: 0 },
    },

    // QR image URL (data URL or path)
    qrDataUrl: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Generate unique secure token before saving
endpointSchema.pre('save', function (next) {
  if (!this.token) {
    this.token = crypto.randomBytes(16).toString('hex');
  }
  next();
});

endpointSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

endpointSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    if (ret.accessControl) {
      delete ret.accessControl.password;
    }
    return ret;
  },
});

// Auto-mark as expired
endpointSchema.methods.checkExpiry = function () {
  if (this.expiresAt && new Date() > this.expiresAt && this.status === 'active') {
    this.status = 'expired';
    return true;
  }
  return false;
};

module.exports = mongoose.model('Endpoint', endpointSchema);
