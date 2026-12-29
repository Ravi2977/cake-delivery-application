const crypto = require('crypto');
const sharp = require('sharp');
const { Media } = require('../models');
const storage = require('./storage');
const { ApiError } = require('../utils/http');
const { toSlug } = require('../utils/slug');

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_WIDTH = 1600;

/**
 * Optimise an uploaded image (auto-rotate, resize, convert to WebP) and store it
 * with the active storage driver. Returns the saved Media document.
 */
async function upload(file, { adminId, maxWidth = MAX_WIDTH } = {}) {
  if (!file) throw ApiError.badRequest('No file received');
  if (!ALLOWED.includes(file.mimetype)) throw ApiError.badRequest('Only JPG, PNG, WebP or GIF images are allowed');

  let buffer = file.buffer;
  let ext = 'gif';
  let mime = file.mimetype;
  let meta;

  try {
    if (file.mimetype === 'image/gif') {
      meta = await sharp(buffer).metadata(); // keep animation untouched
    } else {
      const out = await sharp(buffer)
        .rotate()
        .resize({ width: maxWidth, height: maxWidth, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      buffer = out.data;
      meta = out.info;
      ext = 'webp';
      mime = 'image/webp';
    }
  } catch {
    throw ApiError.badRequest('This file is not a valid image');
  }

  const base = toSlug(String(file.originalname || 'image').replace(/\.[^.]+$/, '')).slice(0, 40) || 'image';
  const fileName = `${base}-${crypto.randomBytes(4).toString('hex')}.${ext}`;

  const driver = await storage.activeDriver();
  const saved = await driver.save(buffer, fileName);

  return Media.create({
    originalName: file.originalname,
    url: saved.url,
    key: saved.key,
    driver: driver.name,
    mime,
    size: buffer.length,
    width: meta?.width,
    height: meta?.height,
    alt: base.replace(/-/g, ' '),
    uploadedBy: adminId,
  });
}

async function remove(id) {
  const media = await Media.findById(id);
  if (!media) throw ApiError.notFound('Image not found');
  await storage.driverByName(media.driver).remove(media.key);
  await media.deleteOne();
  return media;
}

module.exports = { upload, remove, ALLOWED };
