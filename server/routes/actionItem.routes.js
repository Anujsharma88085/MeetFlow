import { Router } from 'express';
import {
  confirmActionItemHandler,
  patchActionItem,
  rejectActionItemHandler,
} from '../controllers/task.controller.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { requireOwner, requireWorkspace } from '../middleware/workspace.js';
import { updateActionItemSchema } from '../validators/task.validator.js';

const router = Router();

router.use(protect, requireWorkspace, requireOwner);

router.patch('/:actionItemId', validateBody(updateActionItemSchema), patchActionItem);
router.post(
  '/:actionItemId/confirm',
  validateBody(updateActionItemSchema),
  confirmActionItemHandler
);
router.post('/:actionItemId/reject', rejectActionItemHandler);

export default router;
