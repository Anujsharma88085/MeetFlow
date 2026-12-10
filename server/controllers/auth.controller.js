import { asyncHandler } from '../utils/asyncHandler.js';
import { COOKIE_NAME, getCookieOptions, signAuthToken } from '../middleware/auth.js';
import {
  changeUserPassword,
  getAuthContext,
  loginUser,
  registerUser,
  removeUserAvatar,
  requestPasswordReset,
  resetPasswordWithToken,
  updateUserAvatar,
  updateUserProfile,
} from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const context = await registerUser(req.body);
  const token = signAuthToken(context.user.id);

  res.cookie(COOKIE_NAME, token, getCookieOptions());
  res.status(201).json({
    success: true,
    message: 'Account and workspace created successfully.',
    data: context,
  });
});

export const login = asyncHandler(async (req, res) => {
  const context = await loginUser(req.body);
  const token = signAuthToken(context.user.id);

  res.cookie(COOKIE_NAME, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: context,
  });
});

export const logout = asyncHandler(async (_req, res) => {
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/',
  });
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const context = await getAuthContext(req.user._id);
  res.status(200).json({
    success: true,
    data: context,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user },
  });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  const user = await updateUserAvatar(req.user._id, req.file);
  res.status(200).json({
    success: true,
    message: 'Profile photo updated successfully.',
    data: { user },
  });
});

export const deleteAvatar = asyncHandler(async (req, res) => {
  const user = await removeUserAvatar(req.user._id);
  res.status(200).json({
    success: true,
    message: 'Profile photo removed.',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await changeUserPassword(req.user._id, req.body);
  const token = signAuthToken(req.user._id);
  res.cookie(COOKIE_NAME, token, getCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const clientOrigin = req.get('origin') || undefined;
  await requestPasswordReset(req.body.email, clientOrigin);

  res.status(200).json({
    success: true,
    message:
      'If an account exists for that email address, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const context = await resetPasswordWithToken(req.params.token, req.body.password);
  const token = signAuthToken(context.user.id);

  res.cookie(COOKIE_NAME, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Password reset successful. You are now signed in.',
    data: context,
  });
});
