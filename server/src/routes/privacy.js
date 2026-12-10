const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { UPLOAD_DIR } = require('../middleware/upload');

/**
 * GET /api/privacy/summary
 * Returns real counts and storage breakdown for temporary vs permanent data.
 */
router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id }).select('_id type expiresAt');
    const ownedIds = ownedEndpoints.map((e) => e._id);
    const tempEndpointIds = ownedEndpoints.filter((e) => e.type !== 'permanent').map((e) => e._id);
    const permEndpointIds = ownedEndpoints.filter((e) => e.type === 'permanent').map((e) => e._id);

    const in24h = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const expiringSoonEpIds = ownedEndpoints
      .filter((e) => e.expiresAt && e.expiresAt <= in24h)
      .map((e) => e._id);

    const [
      activeTemporaryChats,
      temporaryMessages,
      tempDropAgg,
      tempMsgAgg,
      permDropAgg,
      permMsgAgg,
      expiringDropAgg,
      expiringMsgAgg,
    ] = await Promise.all([
      Conversation.countDocuments({ endpoint: { $in: tempEndpointIds }, status: 'active' }),
      Message.countDocuments({ endpoint: { $in: tempEndpointIds }, isDeleted: false }),
      File.aggregate([
        { $match: { endpoint: { $in: tempEndpointIds }, isDeleted: false } },
        { $group: { _id: null, count: { $sum: 1 }, size: { $sum: '$size' } } },
      ]),
      Message.aggregate([
        { $match: { endpoint: { $in: tempEndpointIds }, isDeleted: false, file: { $ne: null } } },
        { $group: { _id: null, count: { $sum: 1 }, size: { $sum: '$file.size' } } },
      ]),
      File.aggregate([
        { $match: { endpoint: { $in: permEndpointIds }, isDeleted: false } },
        { $group: { _id: null, size: { $sum: '$size' } } },
      ]),
      Message.aggregate([
        { $match: { endpoint: { $in: permEndpointIds }, isDeleted: false, file: { $ne: null } } },
        { $group: { _id: null, size: { $sum: '$file.size' } } },
      ]),
      File.aggregate([
        { $match: { endpoint: { $in: expiringSoonEpIds }, isDeleted: false } },
        { $group: { _id: null, size: { $sum: '$size' } } },
      ]),
      Message.aggregate([
        { $match: { endpoint: { $in: expiringSoonEpIds }, isDeleted: false, file: { $ne: null } } },
        { $group: { _id: null, size: { $sum: '$file.size' } } },
      ]),
    ]);

    const tempDrop = tempDropAgg[0] || { count: 0, size: 0 };
    const tempMsg = tempMsgAgg[0] || { count: 0, size: 0 };
    const permSize = (permDropAgg[0]?.size || 0) + (permMsgAgg[0]?.size || 0);
    const expiringSoonBytes = (expiringDropAgg[0]?.size || 0) + (expiringMsgAgg[0]?.size || 0);

    // Next hourly cleanup runs at top of next hour
    const nextCleanup = new Date();
    nextCleanup.setMinutes(0, 0, 0);
    nextCleanup.setHours(nextCleanup.getHours() + 1);

    res.json({
      activeTemporaryChats,
      temporaryMessages,
      temporaryFilesCount: tempDrop.count + tempMsg.count,
      temporaryFilesBytes: tempDrop.size + tempMsg.size,
      permanentFilesBytes: permSize,
      expiringSoonBytes,
      storageUsedBytes: req.user.storageUsedBytes || 0,
      storageMaxBytes: req.user.storageMaxBytes || 5 * 1024 * 1024 * 1024,
      nextCleanupAt: nextCleanup.toISOString(),
      totalEndpoints: ownedIds.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/privacy/temporary-data
 * Immediately purges all temporary-endpoint conversations, messages, and files for the user.
 */
router.delete('/temporary-data', authenticate, async (req, res, next) => {
  try {
    const tempEndpoints = await Endpoint.find({
      owner: req.user._id,
      type: { $in: ['temporary', 'file_drop'] },
    }).select('_id');
    const tempIds = tempEndpoints.map((e) => e._id);

    const [dropFiles, msgFiles] = await Promise.all([
      File.find({ endpoint: { $in: tempIds }, isDeleted: false }).select('storedName size'),
      Message.find({ endpoint: { $in: tempIds }, isDeleted: false, file: { $ne: null } }).select('file.storedName file.size'),
    ]);

    let freedBytes = 0;
    for (const f of dropFiles) {
      const p = path.join(UPLOAD_DIR, f.storedName);
      if (fs.existsSync(p)) try { fs.unlinkSync(p); } catch (_) {}
      freedBytes += f.size || 0;
    }
    for (const m of msgFiles) {
      if (m.file?.storedName) {
        const p = path.join(UPLOAD_DIR, m.file.storedName);
        if (fs.existsSync(p)) try { fs.unlinkSync(p); } catch (_) {}
        freedBytes += m.file.size || 0;
      }
    }

    const [convResult, msgResult, fileResult] = await Promise.all([
      Conversation.deleteMany({ endpoint: { $in: tempIds } }),
      Message.deleteMany({ endpoint: { $in: tempIds } }),
      File.deleteMany({ endpoint: { $in: tempIds } }),
    ]);

    await Endpoint.updateMany(
      { _id: { $in: tempIds } },
      { $set: { 'stats.activeChats': 0, 'stats.filesCount': 0 } }
    );

    if (freedBytes > 0) {
      const owner = await User.findById(req.user._id).select('storageUsedBytes');
      if (owner) {
        owner.storageUsedBytes = Math.max(0, (owner.storageUsedBytes || 0) - freedBytes);
        await owner.save();
      }
    }

    res.json({
      message: 'All temporary data deleted.',
      deletedConversations: convResult.deletedCount || 0,
      deletedMessages: msgResult.deletedCount || 0,
      deletedFiles: fileResult.deletedCount || 0,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
