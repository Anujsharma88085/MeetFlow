import { Router } from 'express';
import {
  dashboardStats,
  recentMeetings,
  upcomingTasks,
} from '../controllers/dashboard.controller.js';
import { protect } from '../middleware/auth.js';
import { requireWorkspace } from '../middleware/workspace.js';

const router = Router();

router.use(protect, requireWorkspace);

router.get('/stats', dashboardStats);
router.get('/recent-meetings', recentMeetings);
router.get('/upcoming-tasks', upcomingTasks);

export default router;
