import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { env, isGoogleOAuthConfigured } from './env.js';
import { findOrCreateGoogleUser } from '../services/auth.service.js';

export const GOOGLE_OAUTH_SCOPES = ['openid', 'email', 'profile'];

let configured = false;

export function configurePassport() {
  if (configured) return passport;

  if (!isGoogleOAuthConfigured()) {
    console.warn(
      '[OAuth] Google OAuth is disabled: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_CALLBACK_URL is missing.'
    );
    return passport;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.googleClientId,
        clientSecret: env.googleClientSecret,
        callbackURL: env.googleCallbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const emailEntry = profile?.emails?.[0];
          const email = emailEntry?.value || profile?._json?.email || '';
          const emailVerified =
            emailEntry?.verified === true ||
            profile?._json?.email_verified === true ||
            profile?._json?.email_verified === 'true';

          const user = await findOrCreateGoogleUser({
            googleId: profile?.id,
            email,
            emailVerified,
            name: profile?.displayName || '',
            profileImage: profile?.photos?.[0]?.value || null,
          });

          return done(null, user);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );

  configured = true;
  return passport;
}

export default passport;
