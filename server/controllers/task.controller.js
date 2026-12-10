import { asyncHandler } from '../utils/asyncHandler.js';
import {
  confirmActionItem,
  deleteConfirmedTask,
  getConfirmedTaskById,
  listConfirmedTasks,
  rejectActionItem,
  updateActionItem,
  updateConfirmedTask,
} from '../services/task.service.js';

export const patchActionItem = asyncHandler(async (req, res) => {
  const actionItem = await updateActionItem(
    req.workspace,
    req.params.actionItemId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: 'Action item updated.',
    data: { actionItem },
  });
});

export const confirmActionItemHandler = asyncHandler(async (req, res) => {
  const task = await confirmActionItem(
    req.workspace,
    req.params.actionItemId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: 'Action item confirmed as workspace task.',
    data: { task },
  });
});

export const rejectActionItemHandler = asyncHandler(async (req, res) => {
  const actionItem = await rejectActionItem(req.workspace, req.params.actionItemId);
  res.status(200).json({
    success: true,
    message: 'Action item rejected.',
    data: { actionItem },
  });
});

export const getTasks = asyncHandler(async (req, res) => {
  const tasks = await listConfirmedTasks(req.workspace._id, req.validatedQuery);
  res.status(200).json({
    success: true,
    data: { tasks },
  });
});

export const getMyTasks = asyncHandler(async (req, res) => {
  const tasks = await listConfirmedTasks(
    req.workspace._id,
    req.validatedQuery,
    req.user._id
  );
  res.status(200).json({
    success: true,
    data: { tasks },
  });
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await getConfirmedTaskById(req.workspace._id, req.params.taskId);
  res.status(200).json({
    success: true,
    data: { task },
  });
});

export const patchTask = asyncHandler(async (req, res) => {
  const task = await updateConfirmedTask({
    workspace: req.workspace,
    user: req.user,
    role: req.workspaceRole,
    taskId: req.params.taskId,
    updates: req.body,
  });
  res.status(200).json({
    success: true,
    message: 'Task updated.',
    data: { task },
  });
});

export const deleteTask = asyncHandler(async (req, res) => {
  await deleteConfirmedTask(req.workspace._id, req.params.taskId);
  res.status(200).json({
    success: true,
    message: 'Task deleted.',
  });
});
