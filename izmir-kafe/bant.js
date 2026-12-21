// Ham fotoğrafın altına videodaki gibi lacivert ürün adı bandı + "YENİ" rozeti ekler (1080x1350).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2]; const posts = JSON.parse(fs.readFileSync(path.join(dir,'posts.json')));
const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:1080,height:1350} });
for (const x of posts) {
  const img = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, x.raw)).toString('base64');
  await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Inter:wght@500&display=swap" rel="stylesheet"><style>
  body{margin:0;width:1080px;height:1350px;background:#fff;font-family:Inter,sans-serif;position:relative;overflow:hidden}
  .ph{position:absolute;inset:0 0 260px 0;background:url(${img}) center/cover}
  .band{position:absolute;left:0;right:0;bottom:0;height:260px;background:#1f2a44;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 70px}
  h1{font-family:'Playfair Display',serif;font-size:92px;margin:0;line-height:1}
  p{font-size:34px;margin:16px 0 0;opacity:.8}
  .cafe{position:absolute;right:70px;bottom:95px;font-size:28px;opacity:.7}
  .new{position:absolute;top:50px;left:50px;background:#1f2a44;color:#fff;border-radius:50%;width:150px;height:150px;display:grid;place-items:center;font:800 38px 'Playfair Display',serif;box-shadow:0 8px 30px #0005}
  </style></head><body><div class="ph"></div>${x.badge?`<div class="new">${esc(x.badge)}</div>`:''}
  <div class="band"><h1>${esc(x.label)}</h1><p>${esc(x.sub)}</p></div><div class="cafe">${esc(x.cafe)}</div></body></html>`, { waitUntil:'networkidle' }).catch(()=>{});
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(dir, x.out), type:'jpeg', quality:88 });
}
await b.close(); })();
