'use strict';
// Sets the password of the operator panel (/yonetim). Usage: npm run super-password
// The password is typed without echo and only its scrypt hash is stored (data/super.json).
const path = require('node:path');
const fs = require('node:fs');
require('./lib'); // loads .env (DB_PATH)
const { DB_PATH } = require('../src/db');
const { hashPassword } = require('../src/auth');
const { passwordProblem } = require('../src/security');

const FILE = path.join(path.dirname(DB_PATH), 'super.json');

function ask(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let buf = '';
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          return resolve(buf);
        }
        if (c === '\u0003') process.exit(130); // Ctrl+C
        if (c === '\u007f' || c === '\b') { buf = buf.slice(0, -1); continue; }
        buf += c;
      }
    };
    stdin.on('data', onData);
  });
}

(async () => {
  const pw = await ask('Yönetim paneli için yeni şifre (ekranda görünmez): ');
  const problem = passwordProblem(pw, ['yonetim']);
  if (problem) { console.error('Şifre uygun değil:', problem); process.exit(1); }
  if (pw.length < 14) { console.error('Şifre uygun değil: yönetim şifresi en az 14 karakter olmalı'); process.exit(1); }
  const again = await ask('Tekrar yazın: ');
  if (again !== pw) { console.error('Şifreler aynı değil.'); process.exit(1); }
  fs.writeFileSync(FILE, JSON.stringify({ hash: hashPassword(pw), setAt: new Date().toISOString() }), { mode: 0o600 });
  console.log('Kaydedildi. Eski yönetim oturumları kapandı. Panel: /yonetim');
})();
