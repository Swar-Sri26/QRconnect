const express = require('express');
const router = express.Router();
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const AnalyticsEvent = require('../models/AnalyticsEvent');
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
 * Returns stats and 7-day time-series needed for the analytics and dashboard pages.
 */
router.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const { endpointId } = req.query;
    const allOwnedEndpoints = await Endpoint.find({ owner: req.user._id });
    const selectedEndpoints = endpointId
      ? allOwnedEndpoints.filter((e) => e._id.toString() === String(endpointId))
      : allOwnedEndpoints;
    const ownedEndpointIds = selectedEndpoints.map((e) => e._id);

    const totalScans = selectedEndpoints.reduce((acc, e) => acc + (e.stats?.scans || 0), 0);
    const uniqueVisitors = selectedEndpoints.reduce((acc, e) => acc + (e.stats?.uniqueVisitors || 0), 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      activeConversations,
      temporaryConvs,
      allParticipants,
      filesReceived,
      scanEvents,
      recentDayConvs,
      recentConvs,
      recentFiles,
      recentMessages,
    ] = await Promise.all([
      Conversation.countDocuments({ endpoint: { $in: ownedEndpointIds }, status: 'active' }),
      Conversation.countDocuments({
        endpoint: { $in: ownedEndpointIds },
        status: 'active',
        expiresAt: { $ne: null },
      }),
      Conversation.distinct('visitor.sessionId', { endpoint: { $in: ownedEndpointIds } }),
      File.countDocuments({ endpoint: { $in: ownedEndpointIds }, isDeleted: false }),
      AnalyticsEvent.find({
        endpoint: { $in: ownedEndpointIds },
        type: 'scan',
        createdAt: { $gte: sevenDaysAgo },
      })
        .select('createdAt')
        .lean(),
      Conversation.find({
        endpoint: { $in: ownedEndpointIds },
        createdAt: { $gte: sevenDaysAgo },
      })
        .select('createdAt status')
        .lean(),
      Conversation.find({ endpoint: { $in: ownedEndpointIds } }).sort({ createdAt: -1 }).limit(5).lean(),
      File.find({ endpoint: { $in: ownedEndpointIds }, isDeleted: false }).sort({ createdAt: -1 }).limit(5).lean(),
      Message.find({ endpoint: { $in: ownedEndpointIds }, senderType: 'visitor', isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const dayBuckets = [];
    const dayMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const entry = { key, name: label, scans: 0, active: 0, expired: 0 };
      dayBuckets.push(entry);
      dayMap[key] = entry;
    }

    for (const ev of scanEvents) {
      const key = new Date(ev.createdAt).toISOString().slice(0, 10);
      if (dayMap[key]) dayMap[key].scans += 1;
    }

    for (const c of recentDayConvs) {
      const key = new Date(c.createdAt).toISOString().slice(0, 10);
      if (dayMap[key]) {
        if (c.status === 'expired') dayMap[key].expired += 1;
        else dayMap[key].active += 1;
      }
    }

    const endpointNameMap = {};
    selectedEndpoints.forEach((e) => { endpointNameMap[e._id.toString()] = e.name; });

    const recentActivity = [];
    recentConvs.forEach((c) => {
      recentActivity.push({
        type: 'connection',
        title: 'New connection',
        description: `${c.visitor?.name || 'Visitor'} connected via ${endpointNameMap[c.endpoint.toString()] || 'endpoint'}`,
        createdAt: c.createdAt,
      });
    });
    recentFiles.forEach((f) => {
      recentActivity.push({
        type: 'file',
        title: 'File uploaded',
        description: `${f.originalName} added to ${endpointNameMap[f.endpoint.toString()] || 'endpoint'}`,
        createdAt: f.createdAt,
      });
    });
    recentMessages.forEach((m) => {
      recentActivity.push({
        type: 'message',
        title: 'New message',
        description: `Received in ${endpointNameMap[m.endpoint.toString()] || 'endpoint'}`,
        createdAt: m.createdAt,
      });
    });
    recentActivity.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const storageGB = ((req.user.storageUsedBytes || 0) / (1024 * 1024 * 1024)).toFixed(2);

    res.json({
      activeConversations,
      temporaryChats: temporaryConvs,
      totalConnections: allParticipants.length,
      storageUsed: `${storageGB} GB`,
      overview: {
        totalScans,
        uniqueVisitors,
        activeConversations,
        filesReceived,
      },
      scanActivity: dayBuckets.map(({ name, scans }) => ({ name, scans })),
      conversationActivity: dayBuckets.map(({ name, active, expired }) => ({ name, active, expired })),
      recentActivity: recentActivity.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
