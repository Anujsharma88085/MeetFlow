import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import passport from 'passport';
import { asyncHandler } from '../utils/asyncHandler.js';
import { env, isGoogleOAuthConfigured } from '../config/env.js';
import { GOOGLE_OAUTH_SCOPES } from '../config/passport.js';
import {
  COOKIE_NAME,
  OAUTH_STATE_COOKIE,
  getCookieOptions,
  getOAuthStateCookieOptions,
  resolveSafeFrontendOrigin,
  resolveSafeRedirectPath,
  signAuthToken,
  signOAuthStatePayload,
  verifyOAuthState,
} from '../middleware/auth.js';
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

  res.cookie(COOKIE_NAME, token, getCookieOptions(req));
  res.status(201).json({
    success: true,
    message: 'Account and workspace created successfully.',
    data: context,
  });
});

export const login = asyncHandler(async (req, res) => {
  const context = await loginUser(req.body);
  const token = signAuthToken(context.user.id);

  res.cookie(COOKIE_NAME, token, getCookieOptions(req));
  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: context,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const opts = getCookieOptions(req);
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
  res.cookie(COOKIE_NAME, token, getCookieOptions(req));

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

  res.cookie(COOKIE_NAME, token, getCookieOptions(req));
  res.status(200).json({
    success: true,
    message: 'Password reset successful. You are now signed in.',
    data: context,
  });
});

function extractOriginFromReferer(req) {
  const referer = req.get('referer');
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

function resolveFrontendFromStateCookie(cookieToken) {
  if (!cookieToken) return resolveSafeFrontendOrigin(null);
  try {
    const decoded = jwt.verify(cookieToken, env.jwtSecret);
    return resolveSafeFrontendOrigin(decoded?.frontendOrigin);
  } catch {
    return resolveSafeFrontendOrigin(null);
  }
}

export function initiateGoogleAuth(req, res, next) {
  const requestedOrigin = req.query.origin || req.get('origin') || extractOriginFromReferer(req);
  const frontendOrigin = resolveSafeFrontendOrigin(requestedOrigin);

  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${frontendOrigin}/login?oauthError=not_configured`);
  }

  const redirectPath = resolveSafeRedirectPath(req.query.redirect);
  const nonce = crypto.randomBytes(24).toString('hex');
  const stateToken = signOAuthStatePayload({ nonce, redirectPath, frontendOrigin });

  res.cookie(OAUTH_STATE_COOKIE, stateToken, getOAuthStateCookieOptions(req));

  return passport.authenticate('google', {
    scope: GOOGLE_OAUTH_SCOPES,
    state: nonce,
    session: false,
    prompt: 'select_account',
  })(req, res, next);
}

export function handleGoogleCallback(req, res, next) {
  const stateCookie = req.cookies?.[OAUTH_STATE_COOKIE];
  const fallbackOrigin = resolveFrontendFromStateCookie(stateCookie);
  const stateOpts = getOAuthStateCookieOptions(req);

  res.clearCookie(OAUTH_STATE_COOKIE, {
    httpOnly: stateOpts.httpOnly,
    secure: stateOpts.secure,
    sameSite: stateOpts.sameSite,
    path: stateOpts.path,
  });

  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${fallbackOrigin}/login?oauthError=not_configured`);
  }

  if (req.query?.error) {
    const errCode = req.query.error === 'access_denied' ? 'cancelled' : 'oauth_failed';
    return res.redirect(`${fallbackOrigin}/login?oauthError=${errCode}`);
  }

  const verifiedState = verifyOAuthState(stateCookie, req.query?.state);
  if (!verifiedState) {
    return res.redirect(`${fallbackOrigin}/login?oauthError=invalid_state`);
  }

  return passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      const code = err?.details?.code || 'oauth_failed';
      console.warn(`[OAuth] Google authentication failed (${code}):`, err?.message || 'No user');
      return res.redirect(`${verifiedState.frontendOrigin}/login?oauthError=${code}`);
    }

    try {
      const token = signAuthToken(user._id);
      res.cookie(COOKIE_NAME, token, getCookieOptions(req));
      return res.redirect(`${verifiedState.frontendOrigin}${verifiedState.redirectPath}`);
    } catch (tokenErr) {
      console.error('[OAuth] Failed issuing JWT after Google login:', tokenErr.message);
      return res.redirect(`${verifiedState.frontendOrigin}/login?oauthError=oauth_failed`);
    }
  })(req, res, next);
}
