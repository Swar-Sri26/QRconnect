const mongoose = require('mongoose');

const analyticsEventSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['scan', 'connection', 'file'],
      required: true,
    },
  },
  { timestamps: true }
);

analyticsEventSchema.index({ owner: 1, endpoint: 1, type: 1, createdAt: -1 });

module.exports = mongoose.model('AnalyticsEvent', analyticsEventSchema);
