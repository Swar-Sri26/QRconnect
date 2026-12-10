
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [
        /^[a-z0-9_]+$/,
        'Username can only contain lowercase letters, numbers, and underscores',
      ],
    },

    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
    },

    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },

    avatarUrl: {
      type: String,
      default: null,
    },

    storageUsedBytes: {
      type: Number,
      default: 0,
      min: 0,
    },

    storageMaxBytes: {
      type: Number,
      default: 5 * 1024 * 1024 * 1024,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    tokenVersion: {
      type: Number,
      default: 0,
    },

    notificationPreferences: {
      connectionRequests: { type: Boolean, default: true },
      newMessages: { type: Boolean, default: true },
      fileUploads: { type: Boolean, default: true },
      expirationWarnings: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    autoIndex: process.env.NODE_ENV !== 'production',
  }
);

// Hash the password before saving a new password.
userSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) return;

  if (this.passwordHash) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  }
});

// Compare a login password with the stored hash.
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash || typeof candidatePassword !== 'string') {
    return false;
  }

  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Provide an id virtual and exclude sensitive/internal fields from JSON.
userSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

userSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    delete ret.tokenVersion;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
