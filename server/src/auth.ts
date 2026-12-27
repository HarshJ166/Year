import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';

export type Env = {
  DB: D1Database;
  AI: Ai;
  /** The only Google account that may use this app. */
  ALLOWED_EMAIL: string;
  BETTER_AUTH_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  BASE_URL: string;
};
export const configured = (env: Env) =>
  !!(env.ALLOWED_EMAIL && env.BETTER_AUTH_SECRET?.length >= 32 && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.BASE_URL);
export const allowed = (env: Env, user: { email: string; emailVerified: boolean }) =>
  user.emailVerified && user.email.trim().toLowerCase() === env.ALLOWED_EMAIL.trim().toLowerCase();

export const createAuth = (env: Env) => betterAuth({
  appName: 'Year',
  baseURL: env.BASE_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: env.DB,
  plugins: [expo()],
  trustedOrigins: ['year365://'],
  socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, prompt: 'select_account' } },
  // Sign-in attempts live in an encrypted cookie, so strangers cannot fill the database.
  account: { storeStateStrategy: 'cookie', encryptOAuthTokens: true },
  // Off by default on Workers, where NODE_ENV is not set.
  rateLimit: { enabled: true },
  advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
  session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
  telemetry: { enabled: false },
  databaseHooks: {
    user: { create: { before: async (user) => {
      if (!allowed(env, user)) return false; // goes back to the app with an error
    } } },
  },
});
