import mongoose from 'mongoose';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireWorkspace = asyncHandler(async (req, _res, next) => {
  const requestedId = req.headers['x-workspace-id'];
  const workspaceId = requestedId || req.user.activeWorkspace;

  let workspace = null;

  if (workspaceId) {
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      throw new AppError('Invalid workspace identifier.', 400);
    }
    workspace = await Workspace.findOne({
      _id: workspaceId,
      'members.user': req.user._id,
    });
  } else {
    workspace = await Workspace.findOne({ 'members.user': req.user._id }).sort({ createdAt: 1 });
  }

  if (!workspace) {
    throw new AppError('Workspace not found or you do not have access to it.', 403);
  }

  const membership = workspace.members.find(
    (m) => m.user.toString() === req.user._id.toString()
  );

  if (!membership) {
    throw new AppError('You are not a member of this workspace.', 403);
  }

  req.workspace = workspace;
  req.workspaceRole = membership.role;
  next();
});

export function requireOwner(req, _res, next) {
  if (req.workspaceRole !== 'OWNER') {
    return next(new AppError('Only workspace owners can perform this action.', 403));
  }
  return next();
}
