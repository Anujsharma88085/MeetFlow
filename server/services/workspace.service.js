import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';

export async function getCurrentWorkspaceDetails(workspaceId, userId) {
  const workspace = await Workspace.findById(workspaceId)
    .populate('owner', 'name email profileImage jobTitle')
    .populate('members.user', 'name email profileImage jobTitle');

  if (!workspace) {
    throw new AppError('Workspace not found.', 404);
  }

  const membership = workspace.members.find(
    (m) => m.user && m.user._id.toString() === userId.toString()
  );

  return {
    id: workspace._id,
    name: workspace.name,
    owner: workspace.owner,
    role: membership?.role || 'MEMBER',
    members: workspace.members.map((m) => ({
      user: {
        id: m.user._id,
        name: m.user.name,
        email: m.user.email,
        profileImage: m.user.profileImage,
        jobTitle: m.user.jobTitle,
      },
      role: m.role,
      joinedAt: m.joinedAt,
    })),
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  };
}

export async function listUserWorkspaces(userId) {
  const workspaces = await Workspace.find({ 'members.user': userId }).sort({ createdAt: 1 });
  return workspaces.map((ws) => {
    const member = ws.members.find((m) => m.user.toString() === userId.toString());
    return {
      id: ws._id,
      name: ws.name,
      role: member?.role || 'MEMBER',
      memberCount: ws.members.length,
    };
  });
}

export async function switchWorkspace(userId, workspaceId) {
  if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
    throw new AppError('Invalid workspace ID.', 400);
  }

  const workspace = await Workspace.findOne({
    _id: workspaceId,
    'members.user': userId,
  });

  if (!workspace) {
    throw new AppError('Workspace not found or access denied.', 403);
  }

  await User.findByIdAndUpdate(userId, { activeWorkspace: workspace._id });
  return getCurrentWorkspaceDetails(workspace._id, userId);
}

export async function updateWorkspaceName(workspace, name, userId) {
  workspace.name = name;
  await workspace.save();
  return getCurrentWorkspaceDetails(workspace._id, userId);
}

export async function getWorkspaceMembers(workspaceId) {
  const workspace = await Workspace.findById(workspaceId).populate(
    'members.user',
    'name email profileImage jobTitle'
  );

  if (!workspace) {
    throw new AppError('Workspace not found.', 404);
  }

  return workspace.members
    .filter((m) => m.user)
    .map((m) => ({
      id: m.user._id,
      name: m.user.name,
      email: m.user.email,
      profileImage: m.user.profileImage,
      jobTitle: m.user.jobTitle,
      role: m.role,
      joinedAt: m.joinedAt,
    }));
}

export async function addWorkspaceMemberByEmail(workspace, email, role = 'MEMBER') {
  const targetUser = await User.findOne({ email: email.toLowerCase() });
  if (!targetUser) {
    throw new AppError(
      'No registered user found with that email. Ask them to sign up for MeetFlow first.',
      404
    );
  }

  const alreadyMember = workspace.members.some(
    (m) => m.user.toString() === targetUser._id.toString()
  );
  if (alreadyMember) {
    throw new AppError('This user is already a member of the workspace.', 409);
  }

  workspace.members.push({
    user: targetUser._id,
    role,
    joinedAt: new Date(),
  });
  await workspace.save();

  if (!targetUser.activeWorkspace) {
    targetUser.activeWorkspace = workspace._id;
    await targetUser.save();
  }

  return getWorkspaceMembers(workspace._id);
}

export async function removeWorkspaceMember(workspace, targetUserId) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new AppError('Invalid user ID.', 400);
  }

  if (workspace.owner.toString() === targetUserId.toString()) {
    throw new AppError('The workspace owner cannot be removed.', 400);
  }

  const memberIdx = workspace.members.findIndex(
    (m) => m.user.toString() === targetUserId.toString()
  );

  if (memberIdx === -1) {
    throw new AppError('Member not found in this workspace.', 404);
  }

  workspace.members.splice(memberIdx, 1);
  await workspace.save();

  const removedUser = await User.findById(targetUserId);
  if (
    removedUser &&
    removedUser.activeWorkspace &&
    removedUser.activeWorkspace.toString() === workspace._id.toString()
  ) {
    const fallbackWorkspace = await Workspace.findOne({ 'members.user': removedUser._id }).sort({
      createdAt: 1,
    });
    removedUser.activeWorkspace = fallbackWorkspace ? fallbackWorkspace._id : null;
    await removedUser.save();
  }

  return getWorkspaceMembers(workspace._id);
}
