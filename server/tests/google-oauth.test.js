import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import passport from 'passport';

// Mock passport.authenticate for Google OAuth HTTP route tests while exercising real state, cookies, and auth.service
let nextMockProfile = null;
let nextMockAuthError = null;

vi.mock('passport-google-oauth20', () => ({
  Strategy: class MockGoogleStrategy {
    constructor(_opts, verify) {
      this.name = 'google';
      this._verify = verify;
    }
    authenticate(req, options) {
      if (options?.state && !req.query?.code && !req.query?.error) {
        const params = new URLSearchParams({
          response_type: 'code',
          scope: (options.scope || []).join(' '),
          state: options.state,
        });
        return this.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
      }
      if (nextMockAuthError) {
        return this.error(nextMockAuthError);
      }
      return this._verify('mock-access-token', 'mock-refresh-token', nextMockProfile, (err, user) => {
        if (err) return this.error(err);
        if (!user) return this.fail({ message: 'No user' });
        return this.success(user);
      });
    }
  },
}));

const { env, resolveGoogleCallbackUrl } = await import('../config/env.js');
env.googleClientId = 'test-google-client-id';
env.googleClientSecret = 'test-google-client-secret';
env.googleCallbackUrl = resolveGoogleCallbackUrl('http://localhost:5001');

const { getCookieOptions } = await import('../middleware/auth.js');
const { User } = await import('../models/User.js');
const { findOrCreateGoogleUser } = await import('../services/auth.service.js');
const { createApp } = await import('../app.js');

let app;

describe('Google OAuth 2.0 Integration & Security', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await mongoose.connect(env.mongodbUri, {
      dbName: 'meetflow_test_google_oauth',
      serverSelectionTimeoutMS: 10000,
    });
    await mongoose.connection.dropDatabase();
    app = createApp();
  });

  beforeEach(() => {
    nextMockProfile = null;
    nextMockAuthError = null;
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('normalizes GOOGLE_CALLBACK_URL and adapts cookie options for local vs HTTPS production', () => {
    expect(resolveGoogleCallbackUrl('http://localhost:5001')).toBe(
      'http://localhost:5001/api/auth/google/callback'
    );
    expect(resolveGoogleCallbackUrl('https://api.meetflow.app/api/auth/google/callback')).toBe(
      'https://api.meetflow.app/api/auth/google/callback'
    );

    const prevProd = env.isProduction;
    env.isProduction = true;
    const httpsCookie = getCookieOptions({
      secure: true,
      get: () => 'https',
    });
    expect(httpsCookie.secure).toBe(true);
    expect(httpsCookie.sameSite).toBe('none');
    expect(httpsCookie.httpOnly).toBe(true);

    const localHttpCookie = getCookieOptions({
      secure: false,
      get: () => undefined,
    });
    expect(localHttpCookie.secure).toBe(false);
    expect(localHttpCookie.sameSite).toBe('lax');
    env.isProduction = prevProd;
  });

  it('Test 1, 2, 6, 7: New Google user signs up, accesses protected routes, refreshes session, signs in again without duplicates, and logs out', async () => {
    const agent = request.agent(app);

    // Initiate OAuth (blocks open redirect too)
    const initRes = await agent.get(
      '/api/auth/google?origin=https://evil.example.com&redirect=https://evil.com/phish'
    );
    expect(initRes.status).toBe(302);
    expect(initRes.headers.location).toContain('accounts.google.com');
    const authUrl = new URL(initRes.headers.location);
    const state = authUrl.searchParams.get('state');
    expect(state).toBeTruthy();
    expect(authUrl.searchParams.get('scope')).toContain('openid');
    expect(authUrl.searchParams.get('scope')).toContain('email');
    expect(authUrl.searchParams.get('scope')).toContain('profile');

    nextMockProfile = {
      id: 'google-uid-1001',
      displayName: 'Grace Hopper',
      emails: [{ value: 'grace@example.com', verified: true }],
      photos: [{ value: 'https://lh3.googleusercontent.com/grace.png' }],
      _json: { email: 'grace@example.com', email_verified: true },
    };

    const cbRes = await agent.get(
      `/api/auth/google/callback?code=mock-code&state=${encodeURIComponent(state)}`
    );
    expect(cbRes.status).toBe(302);
    // Safe fallback to configured CLIENT_URL and /dashboard (no JWT in URL!)
    expect(cbRes.headers.location).toBe('http://localhost:5173/dashboard');
    expect(cbRes.headers.location).not.toContain('token=');

    const setCookies = cbRes.headers['set-cookie'] || [];
    expect(setCookies.some((c) => c.startsWith('meetflow_token=') && c.includes('HttpOnly'))).toBe(
      true
    );

    // Session persistence & protected routes work after Google auth
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('grace@example.com');
    expect(meRes.body.data.user.googleConnected).toBe(true);
    expect(meRes.body.data.user.hasPassword).toBe(false);
    expect(meRes.body.data.workspace.name).toBe("Grace Hopper's Workspace");

    const dashRes = await agent.get('/api/dashboard/stats');
    expect(dashRes.status).toBe(200);

    // Existing Google user signs in again -> no duplicate user
    const initAgain = await agent.get('/api/auth/google');
    const state2 = new URL(initAgain.headers.location).searchParams.get('state');
    const cbAgain = await agent.get(
      `/api/auth/google/callback?code=mock-code&state=${encodeURIComponent(state2)}`
    );
    expect(cbAgain.status).toBe(302);
    expect(await User.countDocuments({ email: 'grace@example.com' })).toBe(1);

    // Logout works after Google authentication
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  it('Test 3 & 4: Existing email/password user safely links Google without overwriting password and keeps local login', async () => {
    const localAgent = request.agent(app);
    await localAgent.post('/api/auth/register').send({
      name: 'Linus Torvalds',
      email: 'linus@example.com',
      password: 'OriginalPassword123!',
    });

    const oauthAgent = request.agent(app);
    const initRes = await oauthAgent.get('/api/auth/google');
    const state = new URL(initRes.headers.location).searchParams.get('state');

    nextMockProfile = {
      id: 'google-uid-2002',
      displayName: 'Linus T',
      emails: [{ value: 'linus@example.com', verified: true }],
      photos: [{ value: 'https://lh3.googleusercontent.com/linus.png' }],
      _json: { email: 'linus@example.com', email_verified: true },
    };

    const cbRes = await oauthAgent.get(
      `/api/auth/google/callback?code=mock-code&state=${encodeURIComponent(state)}`
    );
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.location).toBe('http://localhost:5173/dashboard');
    expect(await User.countDocuments({ email: 'linus@example.com' })).toBe(1);

    // Existing password MUST remain intact and functional
    const localLogin = await request(app).post('/api/auth/login').send({
      email: 'linus@example.com',
      password: 'OriginalPassword123!',
    });
    expect(localLogin.status).toBe(200);
    expect(localLogin.body.data.user.googleConnected).toBe(true);
    expect(localLogin.body.data.user.hasPassword).toBe(true);
  });

  it('Test 8 & 9: Rejects cancelled OAuth, tampered CSRF state, unverified email, and prevents concurrent duplicate creation', async () => {
    const agent = request.agent(app);

    // User cancels consent
    const initRes = await agent.get('/api/auth/google');
    const state = new URL(initRes.headers.location).searchParams.get('state');
    const cancelRes = await agent.get(
      `/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(state)}`
    );
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers.location).toBe('http://localhost:5173/login?oauthError=cancelled');

    // Tampered / missing CSRF state
    const badStateRes = await agent.get('/api/auth/google/callback?code=mock&state=tampered');
    expect(badStateRes.status).toBe(302);
    expect(badStateRes.headers.location).toBe(
      'http://localhost:5173/login?oauthError=invalid_state'
    );

    // Unverified Google email rejected
    const init2 = await agent.get('/api/auth/google');
    const state2 = new URL(init2.headers.location).searchParams.get('state');
    nextMockProfile = {
      id: 'google-uid-unverified',
      displayName: 'Unverified User',
      emails: [{ value: 'unverified@example.com', verified: false }],
      _json: { email: 'unverified@example.com', email_verified: false },
    };
    const unverifiedRes = await agent.get(
      `/api/auth/google/callback?code=mock&state=${encodeURIComponent(state2)}`
    );
    expect(unverifiedRes.status).toBe(302);
    expect(unverifiedRes.headers.location).toBe(
      'http://localhost:5173/login?oauthError=unverified_email'
    );
    expect(await User.findOne({ email: 'unverified@example.com' })).toBeNull();

    // Concurrent calls for the same new Google user create only 1 user
    const [u1, u2] = await Promise.all([
      findOrCreateGoogleUser({
        googleId: 'google-concurrent-1',
        email: 'concurrent@example.com',
        emailVerified: true,
        name: 'Concurrent User',
        profileImage: null,
      }),
      findOrCreateGoogleUser({
        googleId: 'google-concurrent-1',
        email: 'concurrent@example.com',
        emailVerified: true,
        name: 'Concurrent User',
        profileImage: null,
      }),
    ]);
    expect(u1._id.toString()).toBe(u2._id.toString());
    expect(await User.countDocuments({ email: 'concurrent@example.com' })).toBe(1);
  });
});
