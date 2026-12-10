import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addWorkspaceMemberByEmail,
  getCurrentWorkspaceDetails,
  getWorkspaceMembers,
  listUserWorkspaces,
  removeWorkspaceMember,
  switchWorkspace,
  updateWorkspaceName,
} from '../services/workspace.service.js';

export const getWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await listUserWorkspaces(req.user._id);
  res.status(200).json({
    success: true,
    data: { workspaces },
  });
});

export const switchCurrentWorkspace = asyncHandler(async (req, res) => {
  const workspace = await switchWorkspace(req.user._id, req.body.workspaceId);
  res.status(200).json({
    success: true,
    message: 'Switched workspace.',
    data: { workspace },
  });
});

export const getCurrentWorkspace = asyncHandler(async (req, res) => {
  const workspace = await getCurrentWorkspaceDetails(req.workspace._id, req.user._id);
  res.status(200).json({
    success: true,
    data: { workspace },
  });
});

export const updateCurrentWorkspace = asyncHandler(async (req, res) => {
  const workspace = await updateWorkspaceName(req.workspace, req.body.name, req.user._id);
  res.status(200).json({
    success: true,
    message: 'Workspace updated successfully.',
    data: { workspace },
  });
});

export const listMembers = asyncHandler(async (req, res) => {
  const members = await getWorkspaceMembers(req.workspace._id);
  res.status(200).json({
    success: true,
    data: { members },
  });
});

export const addMember = asyncHandler(async (req, res) => {
  const members = await addWorkspaceMemberByEmail(
    req.workspace,
    req.body.email,
    req.body.role
  );
  res.status(201).json({
    success: true,
    message: 'Member added to workspace.',
    data: { members },
  });
});

export const deleteMember = asyncHandler(async (req, res) => {
  const members = await removeWorkspaceMember(req.workspace, req.params.userId);
  res.status(200).json({
    success: true,
    message: 'Member removed from workspace.',
    data: { members },
  });
});
