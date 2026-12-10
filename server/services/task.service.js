import mongoose from 'mongoose';
import { Task } from '../models/Task.js';
import { AppError } from '../utils/AppError.js';

export function computeIsOverdue(task, now = new Date()) {
  if (!task.deadline || task.status === 'COMPLETED') return false;
  return new Date(task.deadline).getTime() < now.getTime();
}

function enrichTask(task, now = new Date()) {
  const plain = typeof task.toObject === 'function' ? task.toObject() : task;
  return {
    ...plain,
    isOverdue: computeIsOverdue(plain, now),
  };
}

function validateWorkspaceAssignee(workspace, assignedTo) {
  if (assignedTo === undefined) return undefined;
  if (assignedTo === null || assignedTo === '') return null;

  if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
    throw new AppError('Invalid assignee user ID.', 400);
  }

  const isMember = workspace.members.some(
    (m) => m.user.toString() === assignedTo.toString()
  );
  if (!isMember) {
    throw new AppError('Tasks can only be assigned to members of this workspace.', 400);
  }

  return assignedTo;
}

function parseDeadlineInput(deadline) {
  if (deadline === undefined) return undefined;
  if (deadline === null || deadline === '') return null;
  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Invalid deadline date.', 400);
  }
  return parsed;
}

export async function updateActionItem(workspace, actionItemId, updates) {
  if (!mongoose.Types.ObjectId.isValid(actionItemId)) {
    throw new AppError('Invalid action item ID.', 400);
  }

  const task = await Task.findOne({ _id: actionItemId, workspace: workspace._id });
  if (!task) {
    throw new AppError('Action item not found in this workspace.', 404);
  }

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.description !== undefined) task.description = updates.description;
  if (updates.priority !== undefined) task.priority = updates.priority;

  const validatedAssignee = validateWorkspaceAssignee(workspace, updates.assignedTo);
  if (validatedAssignee !== undefined) task.assignedTo = validatedAssignee;

  const parsedDeadline = parseDeadlineInput(updates.deadline);
  if (parsedDeadline !== undefined) task.deadline = parsedDeadline;

  await task.save();
  await task.populate('assignedTo', 'name email profileImage');
  return enrichTask(task);
}

export async function confirmActionItem(workspace, actionItemId, updates = {}) {
  if (!mongoose.Types.ObjectId.isValid(actionItemId)) {
    throw new AppError('Invalid action item ID.', 400);
  }

  const task = await Task.findOne({ _id: actionItemId, workspace: workspace._id });
  if (!task) {
    throw new AppError('Action item not found in this workspace.', 404);
  }

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.description !== undefined) task.description = updates.description;
  if (updates.priority !== undefined) task.priority = updates.priority;

  const validatedAssignee = validateWorkspaceAssignee(workspace, updates.assignedTo);
  if (validatedAssignee !== undefined) task.assignedTo = validatedAssignee;

  const parsedDeadline = parseDeadlineInput(updates.deadline);
  if (parsedDeadline !== undefined) task.deadline = parsedDeadline;

  task.reviewStatus = 'CONFIRMED';
  if (!['TODO', 'IN_PROGRESS', 'COMPLETED'].includes(task.status)) {
    task.status = 'TODO';
  }

  await task.save();
  await task.populate('assignedTo', 'name email profileImage');
  await task.populate('meeting', 'title meetingDate');
  return enrichTask(task);
}

export async function rejectActionItem(workspace, actionItemId) {
  if (!mongoose.Types.ObjectId.isValid(actionItemId)) {
    throw new AppError('Invalid action item ID.', 400);
  }

  const task = await Task.findOne({ _id: actionItemId, workspace: workspace._id });
  if (!task) {
    throw new AppError('Action item not found in this workspace.', 404);
  }

  task.reviewStatus = 'REJECTED';
  await task.save();
  return enrichTask(task);
}

export async function listConfirmedTasks(workspaceId, filters = {}, forceUserId = null) {
  const now = new Date();
  const query = {
    workspace: workspaceId,
    reviewStatus: 'CONFIRMED',
  };

  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.priority) {
    query.priority = filters.priority;
  }
  if (filters.meetingId) {
    if (!mongoose.Types.ObjectId.isValid(filters.meetingId)) {
      throw new AppError('Invalid meeting ID filter.', 400);
    }
    query.meeting = filters.meetingId;
  }

  if (forceUserId) {
    query.assignedTo = forceUserId;
  } else if (filters.assignedTo) {
    if (filters.assignedTo === 'unassigned') {
      query.assignedTo = null;
    } else {
      if (!mongoose.Types.ObjectId.isValid(filters.assignedTo)) {
        throw new AppError('Invalid assignee filter.', 400);
      }
      query.assignedTo = filters.assignedTo;
    }
  }

  if (filters.deadline === 'overdue') {
    query.status = { $ne: 'COMPLETED' };
    query.deadline = { $ne: null, $lt: now };
  } else if (filters.deadline === 'today') {
    const startOfDay = new Date(now);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setUTCHours(23, 59, 59, 999);
    query.deadline = { $gte: startOfDay, $lte: endOfDay };
  } else if (filters.deadline === 'week') {
    const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    query.status = { $ne: 'COMPLETED' };
    query.deadline = { $gte: now, $lte: weekAhead };
  } else if (filters.deadline === 'upcoming') {
    query.status = { $ne: 'COMPLETED' };
    query.deadline = { $gte: now };
  }

  if (filters.search) {
    const escaped = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const tasks = await Task.find(query)
    .populate('assignedTo', 'name email profileImage')
    .populate('meeting', 'title meetingDate')
    .populate('createdBy', 'name email')
    .sort({ status: 1, deadline: 1, createdAt: -1 })
    .lean();

  return tasks.map((t) => enrichTask(t, now));
}

export async function getConfirmedTaskById(workspaceId, taskId) {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    throw new AppError('Invalid task ID.', 400);
  }

  const task = await Task.findOne({
    _id: taskId,
    workspace: workspaceId,
    reviewStatus: 'CONFIRMED',
  })
    .populate('assignedTo', 'name email profileImage')
    .populate('meeting', 'title meetingDate')
    .populate('createdBy', 'name email')
    .lean();

  if (!task) {
    throw new AppError('Task not found in this workspace.', 404);
  }

  return enrichTask(task);
}

export async function updateConfirmedTask({ workspace, user, role, taskId, updates }) {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    throw new AppError('Invalid task ID.', 400);
  }

  const task = await Task.findOne({
    _id: taskId,
    workspace: workspace._id,
    reviewStatus: 'CONFIRMED',
  });

  if (!task) {
    throw new AppError('Task not found in this workspace.', 404);
  }

  if (role !== 'OWNER') {
    const isAssignee =
      task.assignedTo && task.assignedTo.toString() === user._id.toString();
    if (!isAssignee) {
      throw new AppError('You can only update tasks assigned to you.', 403);
    }

    const attemptedKeys = Object.keys(updates).filter((k) => updates[k] !== undefined);
    const nonStatusKeys = attemptedKeys.filter((k) => k !== 'status');
    if (nonStatusKeys.length > 0) {
      throw new AppError(
        'Workspace members can only update task status on their assigned tasks.',
        403
      );
    }
  }

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.description !== undefined) task.description = updates.description;
  if (updates.priority !== undefined) task.priority = updates.priority;
  if (updates.status !== undefined) task.status = updates.status;

  const validatedAssignee = validateWorkspaceAssignee(workspace, updates.assignedTo);
  if (validatedAssignee !== undefined) task.assignedTo = validatedAssignee;

  const parsedDeadline = parseDeadlineInput(updates.deadline);
  if (parsedDeadline !== undefined) task.deadline = parsedDeadline;

  await task.save();
  await task.populate('assignedTo', 'name email profileImage');
  await task.populate('meeting', 'title meetingDate');
  await task.populate('createdBy', 'name email');
  return enrichTask(task);
}

export async function deleteConfirmedTask(workspaceId, taskId) {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    throw new AppError('Invalid task ID.', 400);
  }

  const deleted = await Task.findOneAndDelete({
    _id: taskId,
    workspace: workspaceId,
    reviewStatus: 'CONFIRMED',
  });

  if (!deleted) {
    throw new AppError('Task not found in this workspace.', 404);
  }
}
