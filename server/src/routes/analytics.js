const express = require('express');
const router = express.Router();
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const { authenticate } = require('../middleware/auth');

/**
 * GET /api/analytics/overview
 * Aggregated stats for all of the user's endpoints.
 */
router.get('/overview', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id });
    const ownedEndpointIds = ownedEndpoints.map((e) => e._id);

    const totalScans = ownedEndpoints.reduce((acc, e) => acc + e.stats.scans, 0);
    const uniqueVisitors = ownedEndpoints.reduce((acc, e) => acc + e.stats.uniqueVisitors, 0);

    const [activeConvCount, filesCount] = await Promise.all([
      Conversation.countDocuments({ endpoint: { $in: ownedEndpointIds }, status: 'active' }),
      File.countDocuments({ endpoint: { $in: ownedEndpointIds }, isDeleted: false }),
    ]);

    res.json({
      totalScans,
      uniqueVisitors,
      activeConversations: activeConvCount,
      filesReceived: filesCount,
      storageUsedBytes: req.user.storageUsedBytes,
      storageMaxBytes: req.user.storageMaxBytes,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/analytics/recent-activity
 * Last 20 significant events across user's endpoints.
 */
router.get('/recent-activity', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id }).select('_id name');
    const ownedEndpointIds = ownedEndpoints.map((e) => e._id);
    const endpointNameMap = {};
    ownedEndpoints.forEach((e) => { endpointNameMap[e._id.toString()] = e.name; });

    const [recentConvs, recentFiles, recentMessages] = await Promise.all([
      Conversation.find({ endpoint: { $in: ownedEndpointIds } })
        .sort({ createdAt: -1 })
        .limit(7)
        .lean(),
      File.find({ endpoint: { $in: ownedEndpointIds } })
        .sort({ createdAt: -1 })
        .limit(7)
        .lean(),
      Message.find({ endpoint: { $in: ownedEndpointIds }, senderType: 'visitor' })
        .sort({ createdAt: -1 })
        .limit(7)
        .lean(),
    ]);

    const events = [];

    recentConvs.forEach((c) => {
      events.push({
        type: 'connection',
        title: 'New connection',
        description: `${c.visitor.name} connected via ${endpointNameMap[c.endpoint.toString()] || 'endpoint'}`,
        createdAt: c.createdAt,
      });
    });

    recentFiles.forEach((f) => {
      events.push({
        type: 'file',
        title: 'File received',
        description: `${f.originalName} uploaded to ${endpointNameMap[f.endpoint.toString()] || 'endpoint'}`,
        createdAt: f.createdAt,
      });
    });

    recentMessages.forEach((m) => {
      events.push({
        type: 'message',
        title: 'New message',
        description: `Message received in ${endpointNameMap[m.endpoint.toString()] || 'endpoint'}`,
        createdAt: m.createdAt,
      });
    });

    events.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ events: events.slice(0, 20) });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/analytics/dashboard
 * Returns stats needed for the dashboard overview page.
 */
router.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id });
    const ownedEndpointIds = ownedEndpoints.map((e) => e._id);

    const [activeConversations, temporaryConvs, allParticipants] = await Promise.all([
      Conversation.countDocuments({ endpoint: { $in: ownedEndpointIds }, status: 'active' }),
      Conversation.countDocuments({
        endpoint: { $in: ownedEndpointIds },
        status: 'active',
        expiresAt: { $ne: null },
      }),
      Conversation.distinct('visitor.sessionId', { endpoint: { $in: ownedEndpointIds } }),
    ]);

    const storageGB = (req.user.storageUsedBytes / (1024 * 1024 * 1024)).toFixed(2);

    res.json({
      activeConversations,
      temporaryChats: temporaryConvs,
      totalConnections: allParticipants.length,
      storageUsed: `${storageGB} GB`,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
