import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { put } from '@vercel/blob';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const MAX_BYTES = 8 * 1024 * 1024;

export async function processAndStoreImage(file: File, folder = 'gallery'): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Поддерживаются только изображения JPEG, PNG, WebP или AVIF.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Размер файла не должен превышать 8 МБ.');
  }

  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '') || 'gallery';
  const inputBuffer = Buffer.from(await file.arrayBuffer());

  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    const optimizedBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const filename = `${safeFolder}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
    const blob = await put(`smola/${filename}`, optimizedBuffer, {
      access: 'public',
      contentType: 'image/webp',
    });
    return blob.url;
  }

  // Zero-config Vercel production fallback (read-only filesystem without Blob token)
  if (process.env.VERCEL) {
    const compactBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    return `data:image/webp;base64,${compactBuffer.toString('base64')}`;
  }

  const optimizedBuffer = await sharp(inputBuffer)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const filename = `${safeFolder}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, filename), optimizedBuffer);
  return `/uploads/${filename}`;
}
