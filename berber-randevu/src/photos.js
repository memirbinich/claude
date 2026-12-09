'use strict';
// Photo uploads: every image is decoded and re-encoded (WebP), which strips EXIF/GPS metadata
// and neutralises anything that is not a real image. Files get random, unguessable names.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
const { db, DB_PATH } = require('./db');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(path.dirname(DB_PATH), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_BYTES = 8 * 1024 * 1024;
const GALLERY_LIMIT = 24;
const SPECS = {
  logo: { width: 400, height: 400, fit: 'cover' },
  cover: { width: 1600, height: 600, fit: 'cover' },
  gallery: { width: 1600, height: 1600, fit: 'inside', thumb: { width: 480, height: 480, fit: 'cover' } },
};

/** Magic-byte sniffing: only JPEG, PNG, WebP and HEIC/AVIF are accepted. */
function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|mif1|avif|msf1)/.test(buf.toString('ascii', 8, 12))) return 'heif';
  return null;
}

const userError = (msg) => Object.assign(new Error(msg), { userFacing: true });
const fileName = () => `${crypto.randomBytes(16).toString('hex')}.webp`;

async function render(buf, spec) {
  return sharp(buf, { limitInputPixels: 50_000_000, failOn: 'error' })
    .rotate() // honour EXIF orientation before the metadata is dropped
    .resize({ width: spec.width, height: spec.height, fit: spec.fit, withoutEnlargement: spec.fit === 'inside' })
    .webp({ quality: 82 })
    .toBuffer(); // sharp drops all metadata unless withMetadata() is called
}

function unlinkQuiet(f) {
  if (!f) return;
  try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(f))); } catch { /* already gone */ }
}

async function savePhoto(businessId, kind, buf, caption = '') {
  if (!SPECS[kind]) throw userError('Geçersiz fotoğraf türü');
  if (!buf || !buf.length) throw userError('Dosya boş');
  if (buf.length > MAX_BYTES) throw userError('Fotoğraf en fazla 8 MB olabilir');
  if (!sniff(buf)) throw userError('Sadece JPG, PNG, WebP veya HEIC fotoğraf yüklenebilir');
  if (kind === 'gallery') {
    const n = db.prepare("SELECT COUNT(*) n FROM photos WHERE business_id = ? AND kind = 'gallery'").get(businessId).n;
    if (n >= GALLERY_LIMIT) throw userError(`Galeriye en fazla ${GALLERY_LIMIT} fotoğraf eklenebilir`);
  }
  let main;
  let thumb;
  try {
    main = await render(buf, SPECS[kind]);
    if (SPECS[kind].thumb) thumb = await render(buf, SPECS[kind].thumb);
  } catch {
    throw userError('Fotoğraf okunamadı. Başka bir dosya deneyin.');
  }
  const file = fileName();
  fs.writeFileSync(path.join(UPLOAD_DIR, file), main);
  let thumbFile = null;
  if (thumb) { thumbFile = fileName(); fs.writeFileSync(path.join(UPLOAD_DIR, thumbFile), thumb); }

  // Logo and cover are single images: replace the previous one.
  if (kind !== 'gallery') {
    for (const old of db.prepare('SELECT * FROM photos WHERE business_id = ? AND kind = ?').all(businessId, kind)) {
      unlinkQuiet(old.file); unlinkQuiet(old.thumb);
    }
    db.prepare('DELETE FROM photos WHERE business_id = ? AND kind = ?').run(businessId, kind);
  }
  const sort = db.prepare('SELECT COALESCE(MAX(sort), -1) + 1 s FROM photos WHERE business_id = ? AND kind = ?').get(businessId, kind).s;
  const r = db.prepare('INSERT INTO photos (business_id, kind, file, thumb, caption, sort) VALUES (?,?,?,?,?,?)')
    .run(businessId, kind, file, thumbFile, String(caption).slice(0, 120), sort);
  return Number(r.lastInsertRowid);
}

function deletePhoto(businessId, id) {
  const p = db.prepare('SELECT * FROM photos WHERE id = ? AND business_id = ?').get(id, businessId);
  if (!p) return false;
  db.prepare('DELETE FROM photos WHERE id = ?').run(id);
  unlinkQuiet(p.file); unlinkQuiet(p.thumb);
  return true;
}

function updatePhoto(businessId, id, { caption, sort }) {
  db.prepare('UPDATE photos SET caption = COALESCE(?, caption), sort = COALESCE(?, sort) WHERE id = ? AND business_id = ?')
    .run(caption == null ? null : String(caption).slice(0, 120), sort == null ? null : Number(sort) || 0, id, businessId);
}

const url = (f) => (f ? `/u/${f}` : null);
function photosFor(businessId) {
  const rows = db.prepare('SELECT * FROM photos WHERE business_id = ? ORDER BY kind, sort, id').all(businessId);
  const one = (k) => url(rows.find((r) => r.kind === k)?.file);
  return {
    logo: one('logo'),
    cover: one('cover'),
    gallery: rows.filter((r) => r.kind === 'gallery').map((r) => ({ id: r.id, url: url(r.file), thumb: url(r.thumb || r.file), caption: r.caption })),
  };
}

module.exports = { savePhoto, deletePhoto, updatePhoto, photosFor, sniff, UPLOAD_DIR, MAX_BYTES };
