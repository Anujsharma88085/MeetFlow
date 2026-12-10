import { Router } from 'express';
import {
  deleteTask,
  getMyTasks,
  getTaskById,
  getTasks,
  patchTask,
} from '../controllers/task.controller.js';
import { protect } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { requireOwner, requireWorkspace } from '../middleware/workspace.js';
import { listTasksQuerySchema, updateTaskSchema } from '../validators/task.validator.js';

const router = Router();

router.use(protect, requireWorkspace);

router.get('/', validateQuery(listTasksQuerySchema), getTasks);
router.get('/my-tasks', validateQuery(listTasksQuerySchema), getMyTasks);
router.get('/:taskId', getTaskById);
router.patch('/:taskId', validateBody(updateTaskSchema), patchTask);
router.delete('/:taskId', requireOwner, deleteTask);

export default router;
