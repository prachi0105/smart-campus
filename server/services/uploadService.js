import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPG, PNG, WebP, or GIF images are allowed'));
    }
    return cb(null, true);
  },
});

/**
 * Uploads an image buffer to Cloudinary when configured, or falls back to local /uploads.
 */
export async function uploadImageBuffer(file, folder = 'avatars') {
  if (!file?.buffer) {
    throw new ApiError(400, 'No image file provided');
  }

  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `smart-campus/${folder}`,
          resource_type: 'image',
        },
        (err, res) => {
          if (err) return reject(err);
          return resolve(res);
        }
      );
      stream.end(file.buffer);
    });

    return result.secure_url;
  }

  // Local fallback
  const targetDir = path.join(UPLOADS_ROOT, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
  await fs.writeFile(path.join(targetDir, filename), file.buffer);
  return `/uploads/${folder}/${filename}`;
}

export const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter(_req, file, cb) {
    if (
      file.mimetype === 'application/pdf' ||
      ALLOWED_IMAGE_TYPES.has(file.mimetype)
    ) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only PDF or image files (JPG, PNG, WebP) are allowed'));
  },
});

/**
 * Uploads a PDF or image document to Cloudinary when configured, or local /uploads.
 */
export async function uploadDocumentBuffer(file, folder = 'resumes') {
  if (!file?.buffer) {
    throw new ApiError(400, 'No file provided');
  }

  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    const isPdf = file.mimetype === 'application/pdf';
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `smart-campus/${folder}`,
          resource_type: isPdf ? 'raw' : 'image',
        },
        (err, res) => {
          if (err) return reject(err);
          return resolve(res);
        }
      );
      stream.end(file.buffer);
    });

    return result.secure_url;
  }

  const targetDir = path.join(UPLOADS_ROOT, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
  await fs.writeFile(path.join(targetDir, filename), file.buffer);
  return `/uploads/${folder}/${filename}`;
}
