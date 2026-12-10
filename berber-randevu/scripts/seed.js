'use strict';
// Creates a demo shop at /ornek-berber so the whole flow can be tried locally.
const { db, createBusiness } = require('./lib');

const slug = 'ornek-berber';
if (db.prepare('SELECT 1 FROM businesses WHERE slug = ?').get(slug)) {
  console.log(`"${slug}" zaten var, atlanıyor.`);
  process.exit(0);
}
const password = process.env.DEMO_ADMIN_PASSWORD || 'demo1234';
const { id } = createBusiness({
  slug,
  name: 'Örnek Berber',
  tagline: 'DEMO SAYFA – gerçek bir işletme değildir',
  about: 'Örnek Berber, mahallenizin samimi berberi. Saç kesimi, sakal tıraşı, çocuk tıraşı ve bakım paketleriyle hizmetinizdeyiz. Online randevu ile sıra beklemeden, size uyan saatte gelin.',
  phone: '+905000000000',
  address: 'Örnek Mah. Berber Sok. No:1',
  city: 'İzmir',
  district: 'Bayraklı',
  lat: 38.4622,
  lng: 27.1913,
  ownerEmail: process.env.OWNER_EMAIL || '',
  password,
  services: [
    { name: 'Bakım Paketi', description: 'Saç kesimi + saç bakımı + yüz bakımı + buhar maskesi (sakal tıraşı hediye)', price: 1000, original_price: 1200, duration: 60 },
    { name: 'Saç Kesimi', price: 600, duration: 30 },
    { name: 'Sakal Kesimi', price: 300, duration: 30 },
    { name: 'Saç & Sakal Kesimi', price: 700, duration: 45 },
    { name: 'Çocuk Saç Kesimi', price: 450, duration: 30 },
  ],
});
db.prepare('UPDATE businesses SET is_demo = 1 WHERE id = ?').run(id);
// Sample reviews exist only so the demo page is not empty. Never add reviews like this for a real business.
const rev = db.prepare('INSERT INTO reviews (business_id, service_name, customer_name, rating, comment) VALUES (?,?,?,?,?)');
[
  ['Saç & Sakal Kesimi', 'Mert Yılmaz', 5, 'Çok ilgili, kesim tam istediğim gibi oldu.'],
  ['Saç Kesimi', 'Burak Kaya', 5, ''],
  ['Bakım Paketi', 'Emre Demir', 5, 'Paket gerçekten değiyor, çok rahatladım.'],
  ['Çocuk Saç Kesimi', 'Ayşe Şahin', 4, 'Oğlum çok memnun kaldı.'],
].forEach((r) => rev.run(id, ...r));
console.log(`Demo işletme oluşturuldu → /${slug}`);
console.log(`Panel girişi: işletme adresi "${slug}", şifre "${password}"`);
