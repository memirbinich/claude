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

/** "Your trial/subscription ends in N days" mail, once per paid period, 3 days before the end. */
function sendExpiryNotices(now = Date.now()) {
  const { subscription, DAY } = require('./accounts');
  const mail = require('./mail');
  const pay = { price: Number(process.env.PRICE_MONTHLY || 399), iban: String(process.env.PAY_IBAN || '').trim().slice(0, 40), payee: String(process.env.PAY_NAME || '').trim().slice(0, 80),
    whatsapp: String(process.env.SALES_WHATSAPP || '').replace(/\D/g, '').replace(/^0/, '90') };
  const due = db.prepare(`SELECT * FROM businesses WHERE billing = 1 AND is_demo = 0 AND owner_email != ''
    AND paid_until > ? AND paid_until <= ? AND expiry_notice != paid_until`).all(now, now + 3 * DAY);
  for (const b of due) {
    db.prepare('UPDATE businesses SET expiry_notice = paid_until WHERE id = ?').run(b.id);
    mail.trialEnding(b, subscription(b, now), pay);
  }
  return due.length;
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

  every(60 * 60e3, () => {
    const n = sendExpiryNotices();
    if (n) console.log(`[abonelik] ${n} işletmeye süre bitiyor e-postası gönderildi`);
  }, 'abonelik');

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

module.exports = { start, backupNow, every, sendExpiryNotices, BACKUP_DIR };
