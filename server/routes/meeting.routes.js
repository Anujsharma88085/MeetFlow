import { Router } from 'express';
import {
  createSample,
  deleteMeeting,
  getMeetingById,
  getMeetings,
  getMeetingStatus,
  listActionItems,
  patchTranscript,
  regenerateInsights,
  retryProcessing,
  uploadMeeting,
} from '../controllers/meeting.controller.js';
import { protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { uploadAudioMiddleware } from '../middleware/upload.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { requireOwner, requireWorkspace } from '../middleware/workspace.js';
import {
  listMeetingsQuerySchema,
  updateTranscriptSchema,
} from '../validators/meeting.validator.js';

const router = Router();

router.use(protect, requireWorkspace);

router.post(
  '/upload',
  requireOwner,
  aiLimiter,
  uploadAudioMiddleware,
  uploadMeeting
);

router.post('/sample', requireOwner, createSample);

router.get('/', validateQuery(listMeetingsQuerySchema), getMeetings);
router.get('/:meetingId', getMeetingById);
router.get('/:meetingId/status', getMeetingStatus);
router.get('/:meetingId/action-items', listActionItems);

router.patch(
  '/:meetingId/transcript',
  requireOwner,
  validateBody(updateTranscriptSchema),
  patchTranscript
);

router.post('/:meetingId/regenerate', requireOwner, aiLimiter, regenerateInsights);
router.post('/:meetingId/retry', requireOwner, aiLimiter, retryProcessing);
router.delete('/:meetingId', requireOwner, deleteMeeting);

export default router;
