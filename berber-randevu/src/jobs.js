'use strict';
// Background jobs that run inside the web process (no external cron needed).
const fs = require('node:fs');
const path = require('node:path');
const { db, DB_PATH } = require('./db');

const BACKUP_DIR = process.env.BACKUP_DIR || path.join(path.dirname(DB_PATH), 'backups');
const KEEP = Number(process.env.BACKUP_KEEP || 14);

/** Consistent online snapshot of the database (safe while the app is serving requests). */
function backupNow() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const file = path.join(BACKUP_DIR, `berber-${stamp}.db`);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  const old = fs.readdirSync(BACKUP_DIR).filter((f) => /^berber-.*\.db$/.test(f)).sort().slice(0, -KEEP);
  for (const f of old) fs.unlinkSync(path.join(BACKUP_DIR, f));
  return file;
}

function every(ms, fn, name) {
  const run = () => { try { fn(); } catch (e) { console.error(`[${name}] hata:`, e.message); } };
  return setInterval(run, ms).unref();
}

let lastBackupDay = '';
function start() {
  // Check every 10 minutes; take one backup per calendar day.
  every(10 * 60e3, () => {
    const day = new Date().toISOString().slice(0, 10);
    if (day === lastBackupDay) return;
    lastBackupDay = day;
    console.log(`[yedek] alındı: ${backupNow()}`);
    const n = require('./privacy').applyRetention();
    if (n) console.log(`[kvkk] saklama süresi dolan ${n} randevu kaydı anonimleştirildi`);
  }, 'yedek');
}

module.exports = { start, backupNow, every, BACKUP_DIR };
