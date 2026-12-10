const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const Endpoint = require('../models/Endpoint');
const File = require('../models/File');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { authenticate } = require('../middleware/auth');
const { UPLOAD_DIR } = require('../middleware/upload');

/**
 * GET /api/files
 * List all files received by the owner (file_drop files + chat attachments).
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { endpointId } = req.query;

    // Get owned endpoint IDs
    const epQuery = { owner: req.user._id };
    if (endpointId) epQuery._id = endpointId;
    const ownedEndpoints = await Endpoint.find(epQuery).distinct('_id');

    const files = await File.find({ endpoint: { $in: ownedEndpoints }, isDeleted: false })
      .populate('endpoint', 'name type')
      .sort({ createdAt: -1 });

    res.json({ files });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/files/:id/download
 * Owner downloads a specific file.
 */
router.get('/:id/download', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const fileDoc = await File.findOne({
      _id: req.params.id,
      endpoint: { $in: ownedEndpoints },
      isDeleted: false,
    });
    if (!fileDoc) return res.status(404).json({ message: 'File not found.' });

    const filePath = path.join(UPLOAD_DIR, fileDoc.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File no longer available on disk.' });
    }

    // Mark as downloaded
    fileDoc.isDownloaded = true;
    await fileDoc.save();

    res.download(filePath, fileDoc.originalName);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/files/:id
 * Owner deletes a file.
 */
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const fileDoc = await File.findOne({
      _id: req.params.id,
      endpoint: { $in: ownedEndpoints },
    });
    if (!fileDoc) return res.status(404).json({ message: 'File not found.' });

    // Delete from disk
    const filePath = path.join(UPLOAD_DIR, fileDoc.storedName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    fileDoc.isDeleted = true;
    await fileDoc.save();

    // Update owner storage safely (never negative)
    const User = require('../models/User');
    const owner = await User.findById(req.user._id).select('storageUsedBytes');
    if (owner) {
      owner.storageUsedBytes = Math.max(0, (owner.storageUsedBytes || 0) - (fileDoc.size || 0));
      await owner.save();
    }

    // Update endpoint stats
    await Endpoint.findByIdAndUpdate(fileDoc.endpoint, { $inc: { 'stats.filesCount': -1 } });

    res.json({ message: 'File deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/files/analytics
 * Return storage usage for the owner.
 */
router.get('/analytics', authenticate, async (req, res, next) => {
  try {
    const ownedEndpoints = await Endpoint.find({ owner: req.user._id }).distinct('_id');

    const [totalFiles, totalConvFiles] = await Promise.all([
      File.aggregate([
        { $match: { endpoint: { $in: ownedEndpoints }, isDeleted: false } },
        { $group: { _id: null, count: { $sum: 1 }, size: { $sum: '$size' } } },
      ]),
      Message.aggregate([
        { $match: { endpoint: { $in: ownedEndpoints }, isDeleted: false, file: { $ne: null } } },
        { $group: { _id: null, count: { $sum: 1 }, size: { $sum: '$file.size' } } },
      ]),
    ]);

    const dropFiles = totalFiles[0] || { count: 0, size: 0 };
    const chatFiles = totalConvFiles[0] || { count: 0, size: 0 };

    res.json({
      dropFilesCount: dropFiles.count,
      dropFilesSize: dropFiles.size,
      chatFilesCount: chatFiles.count,
      chatFilesSize: chatFiles.size,
      totalCount: dropFiles.count + chatFiles.count,
      totalSize: dropFiles.size + chatFiles.size,
      storageUsedBytes: req.user.storageUsedBytes,
      storageMaxBytes: req.user.storageMaxBytes,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
