const cron = require('node-cron');
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const User = require('../models/User');
const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('../middleware/upload');

async function decrementOwnerStorage(ownerId, bytes) {
  if (!bytes || bytes <= 0) return;
  const owner = await User.findById(ownerId).select('storageUsedBytes');
  if (owner) {
    owner.storageUsedBytes = Math.max(0, (owner.storageUsedBytes || 0) - bytes);
    await owner.save();
  }
}

/**
 * Runs every hour: expire endpoints and conversations past their expiresAt date.
 * Also cleans up files from expired endpoints and temporary conversations.
 */
function startCleanupCron() {
  cron.schedule('0 * * * *', async () => {
    console.log('[CRON] Running expiry cleanup...');
    const now = new Date();

    try {
      const expiredEndpoints = await Endpoint.find({
        status: 'active',
        expiresAt: { $lte: now },
      });

      for (const ep of expiredEndpoints) {
        ep.status = 'expired';
        ep.stats.activeChats = 0;
        await ep.save();

        await Conversation.updateMany(
          { endpoint: ep._id, status: { $in: ['active', 'pending'] } },
          { $set: { status: 'expired' } }
        );

        let freedBytes = 0;

        const dropFiles = await File.find({ endpoint: ep._id, isDeleted: false });
        for (const f of dropFiles) {
          const filePath = path.join(UPLOAD_DIR, f.storedName);
          if (fs.existsSync(filePath)) {
            try { fs.unlinkSync(filePath); } catch (e) { console.error('[CRON] Failed to delete file:', filePath, e.message); }
          }
          freedBytes += f.size || 0;
          f.isDeleted = true;
          await f.save();
        }

        const msgFiles = await Message.find({ endpoint: ep._id, isDeleted: false, file: { $ne: null } });
        for (const m of msgFiles) {
          if (m.file?.storedName) {
            const filePath = path.join(UPLOAD_DIR, m.file.storedName);
            if (fs.existsSync(filePath)) {
              try { fs.unlinkSync(filePath); } catch (e) { console.error('[CRON] Failed to delete chat file:', filePath, e.message); }
            }
            freedBytes += m.file.size || 0;
          }
          m.isDeleted = true;
          await m.save();
        }

        await decrementOwnerStorage(ep.owner, freedBytes);
        console.log(`[CRON] Expired endpoint: ${ep.name} (${ep.id})`);
      }

      // Also expire conversations with their own expiresAt
      const expiredConvsList = await Conversation.find({
        status: { $in: ['active', 'pending'] },
        expiresAt: { $lte: now },
      });

      for (const conv of expiredConvsList) {
        conv.status = 'expired';
        await conv.save();
        let freedBytes = 0;
        const msgFiles = await Message.find({ conversation: conv._id, isDeleted: false, file: { $ne: null } });
        for (const m of msgFiles) {
          if (m.file?.storedName) {
            const filePath = path.join(UPLOAD_DIR, m.file.storedName);
            if (fs.existsSync(filePath)) {
              try { fs.unlinkSync(filePath); } catch (_) {}
            }
            freedBytes += m.file.size || 0;
          }
          m.isDeleted = true;
          await m.save();
        }
        await decrementOwnerStorage(conv.owner, freedBytes);
      }

      console.log(
        `[CRON] Expired ${expiredEndpoints.length} endpoints, ${expiredConvsList.length} conversations`
      );
    } catch (err) {
      console.error('[CRON] Expiry cleanup error:', err.message);
    }
  });

  console.log('[CRON] Expiry cleanup scheduled (every hour)');
}

module.exports = { startCleanupCron };
