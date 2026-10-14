const cron = require('node-cron');
const Endpoint = require('../models/Endpoint');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const File = require('../models/File');
const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('../middleware/upload');

/**
 * Runs every hour: expire endpoints and conversations past their expiresAt date.
 * Also cleans up files from expired endpoints.
 */
function startCleanupCron() {
  // Run every hour
  cron.schedule('0 * * * *', async () => {
    console.log('[CRON] Running expiry cleanup...');
    const now = new Date();

    try {
      // Expire endpoints
      const expiredEndpoints = await Endpoint.find({
        status: 'active',
        expiresAt: { $lte: now },
      });

      for (const ep of expiredEndpoints) {
        ep.status = 'expired';
        await ep.save();

        // Expire related conversations
        await Conversation.updateMany(
          { endpoint: ep._id, status: 'active' },
          { $set: { status: 'expired' } }
        );

        // Delete files from disk for expired file_drop endpoints
        if (ep.type === 'file_drop') {
          const files = await File.find({ endpoint: ep._id, isDeleted: false });
          for (const f of files) {
            const filePath = path.join(UPLOAD_DIR, f.storedName);
            if (fs.existsSync(filePath)) {
              try {
                fs.unlinkSync(filePath);
              } catch (e) {
                console.error('[CRON] Failed to delete file:', filePath, e.message);
              }
            }
            f.isDeleted = true;
            await f.save();
          }
        }

        console.log(`[CRON] Expired endpoint: ${ep.name} (${ep.id})`);
      }

      // Also expire conversations with their own expiresAt
      const expiredConvs = await Conversation.updateMany(
        { status: 'active', expiresAt: { $lte: now } },
        { $set: { status: 'expired' } }
      );

      console.log(
        `[CRON] Expired ${expiredEndpoints.length} endpoints, ${expiredConvs.modifiedCount} conversations`
      );
    } catch (err) {
      console.error('[CRON] Expiry cleanup error:', err.message);
    }
  });

  console.log('[CRON] Expiry cleanup scheduled (every hour)');
}

module.exports = { startCleanupCron };
