import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const COOKIE_NAME = 'meetflow_token';
export const OAUTH_STATE_COOKIE = 'meetflow_oauth_state';

export function signAuthToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn || '7d',
  });
}

function isRequestHttps(req) {
  if (!req) return env.isProduction;
  const forwardedProto = req.get?.('x-forwarded-proto') || req.headers?.['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure);
}

export function getCookieOptions(req = null) {
  const secure = env.isProduction ? isRequestHttps(req) : false;
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function getOAuthStateCookieOptions(req = null) {
  const secure = env.isProduction ? isRequestHttps(req) : false;
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
    path: '/api/auth/google/callback',
  };
}

export function getAllowedClientOrigins() {
  return env.clientUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function resolveSafeFrontendOrigin(requestedOrigin) {
  const allowed = getAllowedClientOrigins();
  const fallback = allowed[0] || 'http://localhost:5173';
  if (!requestedOrigin || typeof requestedOrigin !== 'string') {
    return fallback;
  }
  const normalized = requestedOrigin.trim().replace(/\/$/, '');
  return allowed.includes(normalized) ? normalized : fallback;
}

export function resolveSafeRedirectPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '/dashboard';
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/dashboard';
  }
  return trimmed;
}

export function signOAuthStatePayload({ nonce, redirectPath, frontendOrigin }) {
  return jwt.sign(
    { nonce, redirectPath, frontendOrigin, purpose: 'google_oauth_state' },
    env.jwtSecret,
    { expiresIn: '10m' }
  );
}

export function verifyOAuthState(cookieToken, queryState) {
  if (!cookieToken || !queryState || typeof queryState !== 'string') {
    return null;
  }
  try {
    const decoded = jwt.verify(cookieToken, env.jwtSecret);
    if (decoded?.purpose !== 'google_oauth_state' || !decoded.nonce) {
      return null;
    }
    const a = Buffer.from(String(decoded.nonce));
    const b = Buffer.from(String(queryState));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return {
      redirectPath: resolveSafeRedirectPath(decoded.redirectPath),
      frontendOrigin: resolveSafeFrontendOrigin(decoded.frontendOrigin),
    };
  } catch {
    return null;
  }
}

export const protect = asyncHandler(async (req, _res, next) => {
  let token = req.cookies?.[COOKIE_NAME];

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }

  req.user = user;
  next();
});
