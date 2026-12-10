import { Meeting } from '../models/Meeting.js';
import { processMeetingById } from '../services/meetingProcessor.service.js';

const POLL_INTERVAL_MS = 15000;
const STALE_PROCESSING_MS = 10 * 60 * 1000;

let workerTimer = null;
let isScanning = false;

export async function recoverAndProcessPendingMeetings() {
  if (isScanning) return;
  isScanning = true;

  try {
    const staleThreshold = new Date(Date.now() - STALE_PROCESSING_MS);

    const eligibleMeetings = await Meeting.find({
      isSample: { $ne: true },
      $or: [
        { processingStatus: 'UPLOADED' },
        {
          processingStatus: 'PROCESSING',
          $or: [
            { 'processingLock.locked': false },
            { 'processingLock.lockedAt': { $lt: staleThreshold } },
          ],
        },
      ],
    })
      .select('_id')
      .limit(5);

    for (const meeting of eligibleMeetings) {
      await processMeetingById(meeting._id);
    }
  } catch (err) {
    console.error('[MeetingWorker] Recovery scan error:', err.message);
  } finally {
    isScanning = false;
  }
}

export function startMeetingWorker() {
  if (workerTimer) return;

  // Run an initial recovery pass shortly after startup
  setTimeout(() => {
    recoverAndProcessPendingMeetings().catch(() => {});
  }, 2000);

  workerTimer = setInterval(() => {
    recoverAndProcessPendingMeetings().catch(() => {});
  }, POLL_INTERVAL_MS);

  if (workerTimer.unref) {
    workerTimer.unref();
  }
}

export function stopMeetingWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
