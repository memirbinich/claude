// Gerçek tarayıcıda uçtan uca akış. Playwright kurulu olmalı. EKRAN=klasör verilirse görüntü kaydeder.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const kok = new URL('..', import.meta.url);
const TUR = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const srv = createServer(async (q, y) => {
  const yol = q.url === '/' ? 'index.html' : q.url.slice(1);
  try { y.setHeader('content-type', TUR[yol.split('.').pop()] ?? 'text/plain'); y.end(await readFile(new URL(yol, kok))); } catch { y.statusCode = 404; y.end(); }
}).listen(0);
const adres = `http://localhost:${srv.address().port}/`;
const b = await pw.chromium.launch();
const hatalar = []; const istekler = [];

async function sayfa(secenek = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'], ...secenek });
  const p = await c.newPage(); p.setDefaultTimeout(5000);
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  p.on('pageerror', (x) => hatalar.push(x.message));
  p.on('request', (r) => { if (!r.url().startsWith(adres) && !r.url().includes('fonts.')) istekler.push(r.url()); });
  await p.goto(adres); return p;
}
const cek = async (p, ad) => {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${ad}: yana taşma`);
  if (process.env.EKRAN) await p.screenshot({ path: `${process.env.EKRAN}/${ad}.png`, fullPage: true });
};
const yaz = async (p, t) => { await p.fill('#metin', t); await p.click('#devam'); };
const profil = async (p, yas = '35') => { await p.fill('#yas', yas); await p.click('[data-k=kadin]'); if (Number(yas) <= 55) await p.click('[data-grup=gebe] [data-k=hayir]'); await p.click('#devam'); };

// 1. Tam akış
let p = await sayfa();
await cek(p, '1-giris');
await yaz(p, 'İki gündür başım dönüyor <img src=x onerror=alert(1)>');
await cek(p, '2-tehlike'); await p.click('#devam');
assert.equal(await p.locator('[data-s=bas_donmesi][aria-pressed=true]').count(), 1);
await cek(p, '3-sikayet'); await p.click('#devam');
await p.click('#devam'); assert.ok(await p.locator('#hata').isVisible(), 'boş profil geçmemeli');
await cek(p, '4-profil'); await profil(p);
await cek(p, '5-soru');
for (let i = 0; await p.locator('[data-c]').count(); i++) {
  assert.ok(i < 30);
  const soru = await p.textContent('#soru');
  await p.click(soru.startsWith('Yatakta') ? '[data-c=evet]' : soru.startsWith('Ne zaman') ? '[data-c=gunler]' : soru.startsWith('Seni ne') ? '[data-c=orta]' : '[data-c=hayir]');
}
assert.match(await p.textContent('.tabela'), /Planlı randevu al[\s\S]*Kulak Burun Boğaz/);
assert.equal(await p.locator('#ozet img').count(), 0, 'kullanıcı metni HTML olmamalı');
await p.click('#kopya'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /Süre: Birkaç gündür/);
await cek(p, '6-sonuc');
assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, ''], 'veri saklanmamalı');
await p.click('#geri'); assert.equal(await p.locator('[aria-pressed=true]').count(), 1, 'cevap hatırlanmalı');

// 2. Metindeki tehlike: üç dokunuşta 112
p = await sayfa(); await yaz(p, 'göğsümde baskı var, nefes alamıyorum'); await p.click('#devam');
assert.match(await p.textContent('.tabela'), /112’yi şimdi ara/); await cek(p, '7-acil');
p = await sayfa(); await yaz(p, 'artık yaşamak istemiyorum'); await p.click('#devam');
assert.match(await p.textContent('.tabela'), /Yalnız kalma/);

// 3. Kırmızı bayraklı cevap soruları keser
p = await sayfa(); await yaz(p, 'belim ağrıyor'); await p.click('#devam'); await p.click('#devam'); await profil(p);
await p.click('[data-c=evet]'); assert.match(await p.textContent('h1'), /112/);

// 4. Çocuk ve tanınmayan şikâyet
p = await sayfa(); await yaz(p, 'öksürük'); await p.click('#devam'); await p.click('#devam'); await p.fill('#yas', '9'); await p.click('[data-k=erkek]'); await p.click('#devam');
assert.match(await p.textContent('h2'), /çocuklar için değil/);
p = await sayfa({ colorScheme: 'dark', viewport: { width: 1200, height: 800 } }); await cek(p, '8-koyu-genis');
await yaz(p, 'tuhaf hissediyorum'); await p.click('#devam'); await p.click('#devam'); await profil(p, '60');
while (await p.locator('[data-c]').count()) await p.locator('[data-c]').nth(1).click();
assert.match(await p.textContent('.tabela'), /Aile Hekimliği/); await cek(p, '9-koyu-sonuc');

assert.deepEqual(hatalar, []); assert.deepEqual(istekler, [], 'dış istek olmamalı');
await b.close(); srv.close(); console.log('e2e tamam');
