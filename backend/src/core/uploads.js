// Checks and stores uploaded files.
// Product images are public. Payment slips and sales records are private and
// are only ever sent through an API route that checks permissions.
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { badRequest, notFound } from './errors.js';
import { randomToken } from './crypto.js';

const ROOT = path.resolve('storage');
export const PUBLIC_IMAGES = path.join(ROOT, 'products');
const FOLDERS = { products: PUBLIC_IMAGES, slips: path.join(ROOT, 'slips'), imports: path.join(ROOT, 'imports') };

// The first bytes of a file show what it really is, whatever its name says.
const IMAGE_TYPES = [
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', mime: 'image/png', test: (b) => b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
];

export const imageType = (buffer) => IMAGE_TYPES.find((type) => type.test(buffer)) ?? null;

export const receiveFile = (field, maxMb = 5) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: 1 } }).single(field);

/** Saves an image under a new random name and returns that name. */
export async function saveImage(folder, file) {
  if (!file) throw badRequest('Please choose a file to upload.');
  const type = imageType(file.buffer);
  if (!type) throw badRequest('The file must be a JPG, PNG or WEBP image.', undefined, 'INVALID_FILE_TYPE');
  return saveBuffer(folder, file.buffer, type.ext);
}

export async function saveBuffer(folder, buffer, ext) {
  const name = `${randomToken(16)}.${ext}`;
  await mkdir(FOLDERS[folder], { recursive: true });
  await writeFile(path.join(FOLDERS[folder], name), buffer);
  return name;
}

export async function removeFile(folder, name) {
  if (name) await unlink(path.join(FOLDERS[folder], path.basename(name))).catch(() => {});
}

/** Sends a private file. The caller must check permissions first. */
export function sendPrivateFile(res, next, folder, name) {
  res.set({ 'Cache-Control': 'private, no-store', 'Content-Disposition': 'inline' });
  res.sendFile(path.basename(name), { root: FOLDERS[folder] }, (error) => {
    if (error && !res.headersSent) next(notFound('File'));
  });
}
