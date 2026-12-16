'use strict';
// Creates a full demo shop at /ornek-berber (photos, reviews, every day open) for showing to prospects.
// Usage: npm run seed             -> creates it if missing
//        npm run seed -- --photos  -> redraws the photos of the existing demo shop
//        npm run seed -- --staff   -> adds the 3 demo ustas to an existing demo shop
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, createBusiness } = require('./lib');
const { savePhoto, deletePhoto } = require('../src/photos');
const { addDemoPhotos } = require('./demo-photos');

const slug = process.env.DEMO_SLUG || 'ornek-berber';
const PASS_FILE = path.join(__dirname, '..', 'data', 'demo-panel-sifresi.txt');

function addDemoStaff(id) {
  if (db.prepare('SELECT COUNT(*) n FROM staff WHERE business_id = ?').get(id).n) return false;
  const ins = db.prepare('INSERT INTO staff (business_id, name, title, sort) VALUES (?,?,?,?)');
  [['Ahmet Usta', 'Kurucu usta'], ['Mehmet Usta', 'Fade uzmanı'], ['Can', 'Sakal tasarımı']].forEach(([n, t], i) => ins.run(id, n, t, i));
  return true;
}

(async () => {
  const existing = db.prepare('SELECT id FROM businesses WHERE slug = ?').get(slug);
  if (existing) {
    if (process.argv.includes('--photos')) {
      for (const p of db.prepare('SELECT id FROM photos WHERE business_id = ?').all(existing.id)) deletePhoto(existing.id, p.id);
      await addDemoPhotos(existing.id, savePhoto);
      console.log(`"${slug}" fotoğrafları yenilendi.`);
    } else if (process.argv.includes('--staff')) {
      console.log(addDemoStaff(existing.id) ? `"${slug}" için 3 usta eklendi.` : `"${slug}" zaten ustalı.`);
    } else {
      console.log(`"${slug}" zaten var, atlanıyor. (Fotoğrafları yenilemek için: npm run seed -- --photos)`);
    }
    return;
  }

  // Random panel password unless one is given: the demo is public, a guessable password would let anyone edit it.
  const password = process.env.DEMO_ADMIN_PASSWORD || `Demo-${crypto.randomBytes(6).toString('base64url')}-7`;
  const open = (start, end) => ({ isOpen: true, start, end });
  const { id } = createBusiness({
    slug,
    name: 'Örnek Berber',
    tagline: 'Klasik usul, modern dokunuş · Online randevu',
    about: 'Örnek Berber, mahallenizin samimi berberi. Saç kesimi, sakal tasarımı, çocuk tıraşı ve bakım paketleriyle hizmetinizdeyiz. Sıcak havlu ve buharlı bakım her pakette. Online randevu ile sıra beklemeden, size uyan saatte gelin.',
    phone: '+905000000000',
    address: 'Örnek Mah. Berber Sok. No:1',
    city: 'İzmir',
    district: 'Bayraklı',
    lat: 38.4622,
    lng: 27.1913,
    ownerEmail: process.env.OWNER_EMAIL || '',
    password,
    // Open every day so the demo always has free slots to show.
    hours: {
      monday: open('09:00', '21:00'), tuesday: open('09:00', '21:00'), wednesday: open('09:00', '21:00'),
      thursday: open('09:00', '21:00'), friday: open('09:00', '22:00'), saturday: open('09:00', '22:00'), sunday: open('11:00', '19:00'),
    },
    services: [
      { name: 'Bakım Paketi', description: 'Saç kesimi + saç bakımı + yüz bakımı + buhar maskesi (sakal tıraşı hediye)', price: 1000, original_price: 1200, duration: 60 },
      { name: 'Saç Kesimi', description: 'Yıkama ve şekillendirme dahil', price: 600, duration: 30 },
      { name: 'Skin Fade', description: 'Sıfırdan geçişli modern kesim', price: 700, duration: 45 },
      { name: 'Sakal Kesimi', description: 'Ustura ile kontur, sıcak havlu', price: 300, duration: 30 },
      { name: 'Saç & Sakal Kesimi', price: 800, original_price: 900, duration: 60 },
      { name: 'Çocuk Saç Kesimi', description: '12 yaş altı', price: 450, duration: 30 },
    ],
  });
  db.prepare("UPDATE businesses SET is_demo = 1, instagram = 'ornekberber' WHERE id = ?").run(id);
  addDemoStaff(id);

  // Sample reviews exist only so the demo page is not empty. Never add reviews like this for a real business.
  const rev = db.prepare('INSERT INTO reviews (business_id, service_name, customer_name, rating, comment) VALUES (?,?,?,?,?)');
  [
    ['Saç & Sakal Kesimi', 'Mert Y.', 5, 'Çok ilgili, kesim tam istediğim gibi oldu. Online randevu da çok pratik.'],
    ['Skin Fade', 'Can A.', 5, 'Geçişler kusursuz. Sıra beklemeden girdim çıktım.'],
    ['Saç Kesimi', 'Burak K.', 5, ''],
    ['Bakım Paketi', 'Emre D.', 5, 'Paket gerçekten değiyor, çok rahatladım.'],
    ['Çocuk Saç Kesimi', 'Ayşe Ş.', 4, 'Oğlum çok memnun kaldı, sabırlı davrandılar.'],
    ['Sakal Kesimi', 'Oğuz T.', 5, 'Sıcak havlu ile sakal tıraşı bir numara.'],
  ].forEach((r) => rev.run(id, ...r));

  await addDemoPhotos(id, savePhoto);

  fs.mkdirSync(path.dirname(PASS_FILE), { recursive: true });
  fs.writeFileSync(PASS_FILE, `Demo panel girişi\nİşletme adresi: ${slug}\nŞifre: ${password}\n`);
  console.log(`Demo işletme oluşturuldu → /${slug}`);
  console.log(`Panel şifresi şu dosyada: ${PASS_FILE}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
