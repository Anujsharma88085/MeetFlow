import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const REQUIRED_VARS = [
  'MONGODB_URI',
  'JWT_SECRET',
  'GROQ_API_KEY',
  'GEMINI_API_KEY',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

export function validateEnv({ exitOnError = false } = {}) {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key] || !process.env[key].trim());

  if (missing.length > 0) {
    const message = `[Config] Missing required environment variables in server/.env: ${missing.join(', ')}`;
    if (exitOnError) {
      console.error(message);
      process.exit(1);
    } else {
      console.warn(message);
    }
  }

  return missing;
}

const maxAudioSizeMb = Number(process.env.MAX_AUDIO_SIZE_MB) || 25;

export function parseModelList(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return [];
  return rawValue
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
}

export function buildGeminiModelSequence(primaryModel, fallbackModels = []) {
  const candidates = [
    typeof primaryModel === 'string' ? primaryModel.trim() : '',
    ...(Array.isArray(fallbackModels) ? fallbackModels : parseModelList(fallbackModels)),
  ];

  const seen = new Set();
  const sequence = [];
  for (const model of candidates) {
    if (!model || seen.has(model)) continue;
    seen.add(model);
    sequence.push(model);
  }
  return sequence;
}

export function resolveGoogleCallbackUrl(rawUrl, port = 5000) {
  const defaultPath = '/api/auth/google/callback';
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return `http://localhost:${port}${defaultPath}`;
  }
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = defaultPath;
    }
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return trimmed;
  }
}

const port = Number(process.env.PORT) || 5000;
const googleCallbackUrl = resolveGoogleCallbackUrl(process.env.GOOGLE_CALLBACK_URL, port);

export function isGoogleOAuthConfigured() {
  return Boolean(env.googleClientId && env.googleClientSecret && env.googleCallbackUrl);
}

export const env = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqTranscriptionModel: process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  geminiFallbackModels: parseModelList(process.env.GEMINI_FALLBACK_MODELS),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  googleCallbackUrl,
  appName: process.env.APP_NAME || 'MeetFlow',
  emailFrom: process.env.EMAIL_FROM || 'noreply@meetflow.app',
  emailUsername: process.env.EMAIL_USERNAME || '',
  emailPassword: process.env.EMAIL_PASSWORD || '',
  mailtrapHost: process.env.MAILTRAP_HOST || 'sandbox.smtp.mailtrap.io',
  mailtrapPort: Number(process.env.MAILTRAP_PORT) || 587,
  mailtrapUser: process.env.MAILTRAP_USER || '',
  mailtrapPass: process.env.MAILTRAP_PASS || '',
  maxAudioSizeMb,
  maxAudioSizeBytes: maxAudioSizeMb * 1024 * 1024,
};
