import { Router } from 'express';
import {
  addMember,
  deleteMember,
  getCurrentWorkspace,
  getWorkspaces,
  listMembers,
  switchCurrentWorkspace,
  updateCurrentWorkspace,
} from '../controllers/workspace.controller.js';
import { protect } from '../middleware/auth.js';
import { requireOwner, requireWorkspace } from '../middleware/workspace.js';
import { validateBody } from '../middleware/validate.js';
import {
  addMemberSchema,
  switchWorkspaceSchema,
  updateWorkspaceSchema,
} from '../validators/workspace.validator.js';

const router = Router();

router.use(protect);

router.get('/', getWorkspaces);
router.post('/switch', validateBody(switchWorkspaceSchema), switchCurrentWorkspace);

router.get('/current', requireWorkspace, getCurrentWorkspace);
router.patch(
  '/current',
  requireWorkspace,
  requireOwner,
  validateBody(updateWorkspaceSchema),
  updateCurrentWorkspace
);

router.get('/members', requireWorkspace, listMembers);
router.post(
  '/members',
  requireWorkspace,
  requireOwner,
  validateBody(addMemberSchema),
  addMember
);
router.delete('/members/:userId', requireWorkspace, requireOwner, deleteMember);

export default router;
