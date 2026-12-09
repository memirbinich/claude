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
  // Photos have unique, never-reused names, so an incremental copy is enough.
  const { UPLOAD_DIR } = require('./photos');
  const upBackup = path.join(BACKUP_DIR, 'uploads');
  fs.mkdirSync(upBackup, { recursive: true });
  for (const f of fs.readdirSync(UPLOAD_DIR)) {
    const dest = path.join(upBackup, f);
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(UPLOAD_DIR, f), dest);
  }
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
  const { sendDueReminders } = require('./reminders');
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const n = await sendDueReminders();
      if (n) console.log(`[hatırlatma] ${n} e-posta gönderildi`);
    } catch (e) { console.error('[hatırlatma] hata:', e.message); } finally { busy = false; }
  }, 5 * 60e3).unref();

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
