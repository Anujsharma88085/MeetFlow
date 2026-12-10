import multer from 'multer';
import path from 'path';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.webm']);

const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/webm',
  'video/webm',
]);

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError(
        'Unsupported audio format. Please upload an MP3, WAV, M4A, or WEBM file.',
        400
      )
    );
  }

  if (mime && mime !== 'application/octet-stream' && !ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      new AppError(
        `Invalid file MIME type (${mime}). Only audio recordings (MP3, WAV, M4A, WEBM) are allowed.`,
        400
      )
    );
  }

  return cb(null, true);
}

export const uploadAudioMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxAudioSizeBytes,
  },
}).single('audio');

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function imageFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return cb(
      new AppError('Unsupported image format. Please upload a JPG, PNG, or WEBP image.', 400)
    );
  }

  if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
    return cb(new AppError('Invalid image MIME type. Only JPG, PNG, or WEBP allowed.', 400));
  }

  return cb(null, true);
}

export const uploadAvatarMiddleware = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: MAX_AVATAR_BYTES,
  },
}).single('avatar');
