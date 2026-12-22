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

p = await sayfa(); await yaz(p, 'tansiyon ilacımı bırakmak istiyorum'); await p.click('#devam'); assert.match(await p.textContent('h2'), /bırakma/); await cek(p, '15-ilac');

// 4. Çocuk ve tanınmayan şikâyet
p = await sayfa(); await yaz(p, 'öksürük'); await p.click('#devam'); await p.click('#devam'); await p.fill('#yas', '9'); await p.click('[data-k=erkek]'); await p.click('#devam');
assert.match(await p.textContent('h2'), /çocuklar için değil/);
p = await sayfa({ colorScheme: 'dark', viewport: { width: 1200, height: 800 } }); await cek(p, '8-koyu-genis');
await yaz(p, 'tuhaf hissediyorum'); await p.click('#devam'); await p.click('#devam'); await profil(p, '60');
while (await p.locator('[data-c]').count()) await p.locator('[data-c]').nth(1).click();
assert.match(await p.textContent('.tabela'), /Aile Hekimliği/); await cek(p, '9-koyu-sonuc');

// 5. Kan tahlili: yapıştır, doğrula, yorumla
p = await sayfa(); await p.click('#ornek'); await p.click('#tdevam');
assert.equal(await p.locator('.satir').count(), 6); await cek(p, '10-tahlil');
await p.click('#devam'); assert.match(await p.textContent('#hata'), /Yaşını/);
await p.fill('#yas', '34'); await p.click('[data-k=kadin]'); await p.click('[data-k=hayir]'); await p.click('#devam');
assert.match(await p.textContent('h1'), /Tehlikeli olabilir/); assert.match(await p.textContent('.deger >> nth=0'), /Potasyum[\s\S]*Kritik[\s\S]*Sağlık Bakanlığı/);
assert.equal(await p.locator('.deger').count(), await p.locator('.kaynak:has(a[href^=https])').count(), 'her değerin kaynağı var'); await cek(p, '11-tahlil-sonuc');
assert.ok(!/6,1|34/.test(await p.inputValue('#bildirim')), 'bildirimde değer yok');
await p.click('#sikayetim'); await p.click('#devam'); await p.click('[data-s=cilt]'); await p.click('#devam'); await p.click('#devam');
while (await p.locator('[data-c]').count()) await p.locator('[data-c]').nth((await p.textContent('#soru')).startsWith('Ne zaman') || (await p.textContent('#soru')).startsWith('Seni ne') ? 0 : 1).click();
assert.match(await p.textContent('h1'), /acil servise/); assert.match(await p.textContent('#ozet'), /Potasyum \(K\): 6,1/); await cek(p, '14-tahlil-ve-sikayet');
p = await sayfa(); await p.click('#ornek'); await p.click('#tdevam'); await p.fill('#yas', '34'); await p.click('[data-k=kadin]'); await p.click('[data-k=hayir]'); await p.click('#devam');
await p.click('#geri'); await p.click('[data-sil="4"]'); assert.equal(await p.locator('.satir').count(), 5); await p.click('#devam');
assert.match(await p.textContent('h1'), /Acil sınırda değil/); await cek(p, '12-tahlil-orta');
await p.click('#sikayetim'); assert.match(await p.textContent('h2'), /Şu anda bunlardan/);
p = await sayfa({ colorScheme: 'dark' }); await p.click('#elle'); await p.selectOption('[data-a=test]', 'tsh'); await p.fill('[data-a=deger]', '3<b>'); await p.fill('#yas', '40'); await p.click('[data-k=erkek]'); await p.click('#devam');
assert.match(await p.textContent('h1'), /kontrol et/); assert.equal(await p.locator('.sayi b b').count(), 0); await p.click('#geri');
await p.fill('[data-a=deger]', '3'); await p.click('#devam'); assert.match(await p.textContent('h1'), /rapor aralığı/); await p.click('#geri');
await p.fill('[data-a=alt]', '0,3'); await p.fill('[data-a=ust]', '4,2'); await p.click('#devam'); assert.match(await p.textContent('h1'), /sınırların içinde/); await cek(p, '13-tahlil-koyu');
await p.click('#geri'); await p.fill('#yas', '9'); await p.click('#devam'); assert.match(await p.textContent('h2'), /Çocuk/);

assert.deepEqual(hatalar, []); assert.deepEqual(istekler, [], 'dış istek olmamalı');
await b.close(); srv.close(); console.log('e2e tamam');
