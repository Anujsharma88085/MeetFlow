import crypto from 'crypto';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';
import Email, { isEmailConfigured } from '../utils/email.js';
import { deleteImageFromCloudinary, uploadImageBuffer } from './cloudinary.service.js';

export async function registerUser({ name, email, password, workspaceName }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
  });

  const resolvedWorkspaceName = workspaceName?.trim() || `${name}'s Workspace`;

  const workspace = await Workspace.create({
    name: resolvedWorkspaceName,
    owner: user._id,
    members: [{ user: user._id, role: 'OWNER' }],
  });

  user.activeWorkspace = workspace._id;
  await user.save();

  return getAuthContext(user._id);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.password) {
    throw new AppError(
      'This account uses Google Sign-In. Please continue with Google or reset your password.',
      401
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  return getAuthContext(user._id);
}

export async function getAuthContext(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const workspaces = await Workspace.find({ 'members.user': user._id })
    .select('name owner members createdAt updatedAt')
    .sort({ createdAt: 1 });

  let currentWorkspace = null;
  if (user.activeWorkspace) {
    currentWorkspace = workspaces.find(
      (ws) => ws._id.toString() === user.activeWorkspace.toString()
    );
  }
  if (!currentWorkspace && workspaces.length > 0) {
    currentWorkspace = workspaces[0];
    user.activeWorkspace = currentWorkspace._id;
    await user.save();
  }

  const currentMember = currentWorkspace?.members.find(
    (m) => m.user.toString() === user._id.toString()
  );

  return {
    user: user.toSafeObject(),
    workspace: currentWorkspace
      ? {
          id: currentWorkspace._id,
          name: currentWorkspace.name,
          owner: currentWorkspace.owner,
          role: currentMember?.role || 'MEMBER',
          memberCount: currentWorkspace.members.length,
        }
      : null,
    workspaces: workspaces.map((ws) => {
      const m = ws.members.find((mem) => mem.user.toString() === user._id.toString());
      return {
        id: ws._id,
        name: ws.name,
        role: m?.role || 'MEMBER',
        memberCount: ws.members.length,
      };
    }),
  };
}

export async function updateUserProfile(userId, updates) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.jobTitle !== undefined) user.jobTitle = updates.jobTitle;

  await user.save();
  return user.toSafeObject();
}

export async function updateUserAvatar(userId, file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('Please choose a valid non-empty image file.', 400);
  }

  const user = await User.findById(userId).select('+profileImagePublicId');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const uploaded = await uploadImageBuffer(file.buffer, {
    originalFilename: file.originalname,
    userId: user._id.toString(),
  });

  const previousPublicId = user.profileImagePublicId;
  user.profileImage = uploaded.imageUrl;
  user.profileImagePublicId = uploaded.publicId;
  await user.save();

  if (previousPublicId) {
    await deleteImageFromCloudinary(previousPublicId);
  }

  return user.toSafeObject();
}

export async function removeUserAvatar(userId) {
  const user = await User.findById(userId).select('+profileImagePublicId');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const previousPublicId = user.profileImagePublicId;
  user.profileImage = null;
  user.profileImagePublicId = null;
  await user.save();

  if (previousPublicId) {
    await deleteImageFromCloudinary(previousPublicId);
  }

  return user.toSafeObject();
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (user.password) {
    if (!currentPassword) {
      throw new AppError('Current password is required.', 400);
    }
    const isCurrentValid = await user.comparePassword(currentPassword);
    if (!isCurrentValid) {
      throw new AppError('Current password is incorrect.', 401);
    }

    if (currentPassword === newPassword) {
      throw new AppError('New password must be different from your current password.', 400);
    }
  }

  user.password = newPassword;
  user.hasPassword = true;
  await user.save();

  return user.toSafeObject();
}

export async function requestPasswordReset(email, clientBaseUrl) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return { queued: false };
  }

  if (!isEmailConfigured()) {
    console.warn(
      '[Email] Password reset requested, but SMTP credentials are not configured in server/.env.'
    );
    return { queued: false };
  }

  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const baseUrl = (clientBaseUrl || env.clientUrl.split(',')[0] || 'http://localhost:5173')
    .trim()
    .replace(/\/$/, '');
  const resetUrl = `${baseUrl}/reset-password/${resetToken}`;

  // Dispatch asynchronously so slow/blocked SMTP never hangs the HTTP response or UI
  setImmediate(() => {
    new Email(user, resetUrl, { expiresInMinutes: '15' })
      .sendPasswordReset()
      .catch(async (err) => {
        console.error(
          `[Email] Background password reset email failed for user ${user._id}:`,
          err.message
        );
        try {
          await User.updateOne(
            { _id: user._id },
            { $set: { passwordResetToken: null, passwordResetExpires: null } }
          );
        } catch (cleanupErr) {
          console.error('[Email] Failed to clear reset token after SMTP error:', cleanupErr.message);
        }
      });
  });

  return { queued: true };
}

export async function resetPasswordWithToken(rawToken, newPassword) {
  if (!rawToken || !rawToken.trim()) {
    throw new AppError('Reset token is missing.', 400);
  }

  const hashedToken = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError('Password reset link is invalid or has expired.', 400);
  }

  user.password = newPassword;
  user.hasPassword = true;
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  await user.save();

  return getAuthContext(user._id);
}

async function ensureDefaultWorkspaceForUser(user) {
  const existingWorkspace = await Workspace.findOne({ 'members.user': user._id }).sort({
    createdAt: 1,
  });

  if (existingWorkspace) {
    if (!user.activeWorkspace) {
      user.activeWorkspace = existingWorkspace._id;
      await user.save();
    }
    return existingWorkspace;
  }

  const workspace = await Workspace.create({
    name: `${user.name}'s Workspace`,
    owner: user._id,
    members: [{ user: user._id, role: 'OWNER' }],
  });

  user.activeWorkspace = workspace._id;
  await user.save();
  return workspace;
}

function normalizeGoogleDisplayName(rawName, email) {
  const cleaned = String(rawName || '').trim();
  if (cleaned.length >= 2) {
    return cleaned.slice(0, 100);
  }
  const emailPrefix = String(email || 'User')
    .split('@')[0]
    .replace(/[^a-zA-Z0-9._-\s]/g, '')
    .trim();
  if (emailPrefix.length >= 2) {
    return emailPrefix.slice(0, 100);
  }
  return 'MeetFlow User';
}

export async function findOrCreateGoogleUser({
  googleId,
  email,
  emailVerified,
  name,
  profileImage,
}) {
  if (!googleId) {
    throw new AppError('Google account identifier is missing.', 400);
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new AppError('Google account did not provide an email address.', 400);
  }

  if (!emailVerified) {
    throw new AppError(
      'Your Google email address must be verified before signing in.',
      403,
      { code: 'unverified_email' }
    );
  }

  // Case 2: Existing Google-linked user
  let user = await User.findOne({ googleId });
  if (user) {
    if (!user.profileImage && profileImage) {
      user.profileImage = profileImage;
      await user.save();
    }
    await ensureDefaultWorkspaceForUser(user);
    return user;
  }

  // Case 3: Existing email/password user -> safe linking (preserve password)
  user = await User.findOne({ email: normalizedEmail });
  if (user) {
    if (user.googleId && user.googleId !== googleId) {
      throw new AppError(
        'This email is already linked to a different Google account.',
        409,
        { code: 'account_conflict' }
      );
    }

    user.googleId = googleId;
    if (!user.profileImage && profileImage) {
      user.profileImage = profileImage;
    }
    await user.save();
    await ensureDefaultWorkspaceForUser(user);
    return user;
  }

  // Case 1: New Google user (handle concurrent duplicate insert safely)
  const safeName = normalizeGoogleDisplayName(name, normalizedEmail);
  try {
    user = await User.create({
      name: safeName,
      email: normalizedEmail,
      googleId,
      profileImage: profileImage || null,
      hasPassword: false,
    });
  } catch (err) {
    if (err?.code === 11000) {
      user = await User.findOne({
        $or: [{ googleId }, { email: normalizedEmail }],
      });
      if (!user) throw err;
      if (user.googleId && user.googleId !== googleId) {
        throw new AppError(
          'This email is already linked to a different Google account.',
          409,
          { code: 'account_conflict' }
        );
      }
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save();
      }
    } else {
      throw err;
    }
  }

  await ensureDefaultWorkspaceForUser(user);
  return user;
}
