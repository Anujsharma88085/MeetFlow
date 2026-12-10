import { v2 as cloudinary } from 'cloudinary';
import path from 'path';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

let configured = false;

function ensureConfigured() {
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    throw new AppError('Cloudinary storage is not configured on the server.', 500);
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
      secure: true,
    });
    configured = true;
  }
}

export async function uploadAudioBuffer(buffer, { originalFilename, workspaceId }) {
  ensureConfigured();

  const baseName = path
    .basename(originalFilename || 'meeting-recording', path.extname(originalFilename || ''))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'video',
        folder: `meetflow/workspaces/${workspaceId}/meetings`,
        public_id: `${Date.now()}-${baseName}`,
        use_filename: false,
      },
      (error, result) => {
        if (error) {
          return reject(
            new AppError(
              `Failed to store audio recording in Cloudinary: ${error.message || 'Upload error'}`,
              502
            )
          );
        }
        return resolve({
          audioUrl: result.secure_url,
          cloudinaryPublicId: result.public_id,
          format: result.format || null,
          duration: typeof result.duration === 'number' ? result.duration : null,
          bytes: result.bytes || buffer.length,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export async function deleteAudioFromCloudinary(publicId) {
  if (!publicId) return;
  try {
    ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'video' });
  } catch (err) {
    console.warn(`[Cloudinary] Failed to delete asset ${publicId}:`, err.message);
  }
}

export async function uploadImageBuffer(buffer, { originalFilename, userId }) {
  ensureConfigured();

  const baseName = path
    .basename(originalFilename || 'avatar', path.extname(originalFilename || ''))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'image',
        folder: `meetflow/avatars/${userId}`,
        public_id: `${Date.now()}-${baseName}`,
        transformation: [{ width: 320, height: 320, crop: 'fill', gravity: 'face' }],
        use_filename: false,
      },
      (error, result) => {
        if (error) {
          return reject(
            new AppError(
              `Failed to upload profile photo to Cloudinary: ${error.message || 'Upload error'}`,
              502
            )
          );
        }
        return resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export async function deleteImageFromCloudinary(publicId) {
  if (!publicId) return;
  try {
    ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    console.warn(`[Cloudinary] Failed to delete image ${publicId}:`, err.message);
  }
}
