'use strict';
// Draws simple illustrated logo, cover and gallery images for the demo shop, so it never looks empty.
// They are drawn here (SVG -> sharp), not downloaded, so there are no licence questions.
const sharp = require('sharp');

const RED = '#c8102e', NAVY = '#1d3f8f', BRASS = '#c9a45c', INK = '#121214', CREAM = '#f3efe7';

const scissors = (x, y, s, color) => `
<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round">
  <circle cx="-34" cy="52" r="20"/><circle cx="34" cy="52" r="20"/>
  <path d="M-20 38 L44 -70"/><path d="M20 38 L-44 -70"/><circle cx="0" cy="12" r="5" fill="${color}"/>
</g>`;
const razor = (x, y, s, color) => `
<g transform="translate(${x} ${y}) scale(${s}) rotate(-30)">
  <rect x="-12" y="-10" width="24" height="120" rx="12" fill="${color}"/>
  <path d="M-10 -10 L-10 -120 Q60 -120 60 -60 L12 -10 Z" fill="none" stroke="${color}" stroke-width="7" stroke-linejoin="round"/>
  <circle cx="0" cy="-6" r="6" fill="${INK}"/>
</g>`;
const comb = (x, y, s, color) => {
  let teeth = '';
  for (let i = 0; i < 14; i++) teeth += `<rect x="${-84 + i * 12}" y="0" width="6" height="46" rx="3" fill="${color}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s}) rotate(12)"><rect x="-90" y="-24" width="180" height="28" rx="10" fill="${color}"/>${teeth}</g>`;
};
const pole = (x, y, h) => `
<defs><pattern id="st" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
  <rect width="15" height="60" fill="${RED}"/><rect x="15" width="15" height="60" fill="#fff"/>
  <rect x="30" width="15" height="60" fill="${NAVY}"/><rect x="45" width="15" height="60" fill="#fff"/></pattern></defs>
<rect x="${x - 34}" y="${y - 22}" width="68" height="24" rx="10" fill="${BRASS}"/>
<rect x="${x - 26}" y="${y}" width="52" height="${h}" rx="6" fill="url(#st)"/>
<rect x="${x - 34}" y="${y + h - 2}" width="68" height="24" rx="10" fill="${BRASS}"/>`;
const label = (w, h, text) => `
<rect x="50" y="${h - 170}" width="${Math.min(w - 100, 70 + text.length * 40)}" height="110" rx="22" fill="rgba(0,0,0,.6)"/>
<text x="85" y="${h - 96}" font-family="Georgia, serif" font-size="62" font-weight="700" fill="${CREAM}">${text}</text>`;
const bg = (w, h, a, b) => `
<defs><radialGradient id="g" cx="30%" cy="25%" r="90%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>`;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

function logo() {
  return svg(800, 800, `
<rect width="800" height="800" fill="${INK}"/>
<circle cx="400" cy="400" r="330" fill="none" stroke="${BRASS}" stroke-width="14"/>
<circle cx="400" cy="400" r="300" fill="none" stroke="${BRASS}" stroke-width="3"/>
${scissors(400, 250, 1.1, BRASS)}
<text x="400" y="520" text-anchor="middle" font-family="Georgia, serif" font-size="150" font-weight="700" fill="${CREAM}">ÖB</text>
<text x="400" y="600" text-anchor="middle" font-family="Georgia, serif" font-size="40" letter-spacing="10" fill="${BRASS}">EST. 2026</text>`);
}

function cover() {
  return svg(1600, 600, `
${bg(1600, 600, '#2a1d1f', INK)}
${pole(180, 120, 360)}${pole(1420, 120, 360)}
${scissors(560, 290, 2.2, 'rgba(201,164,92,.85)')}
${razor(1080, 380, 1.8, 'rgba(243,239,231,.85)')}
${comb(820, 470, 1.4, 'rgba(201,164,92,.55)')}`);
}

const GALLERY = [
  ['Skin fade', '#3a1218', INK, (w, h) => scissors(w / 2, h / 2 - 60, 2.6, BRASS)],
  ['Sakal tasarımı', '#13233f', INK, (w, h) => razor(w / 2 - 40, h / 2 + 60, 2.4, CREAM)],
  ['Klasik kesim', '#3b2f1c', INK, (w, h) => comb(w / 2, h / 2 - 40, 2.6, BRASS)],
  ['Sıcak havlu', '#2b2b31', INK, (w, h) => `<g fill="none" stroke="${CREAM}" stroke-width="14" stroke-linecap="round">
      <path d="M${w / 2 - 120} ${h / 2 - 160} q40 -50 0 -100 M${w / 2} ${h / 2 - 160} q40 -50 0 -100 M${w / 2 + 120} ${h / 2 - 160} q40 -50 0 -100"/></g>
      <rect x="${w / 2 - 240}" y="${h / 2 - 100}" width="480" height="180" rx="40" fill="${BRASS}"/>
      <rect x="${w / 2 - 240}" y="${h / 2 - 30}" width="480" height="14" fill="${INK}" opacity=".25"/>`],
  ['Çocuk tıraşı', '#1d3324', INK, (w, h) => `${scissors(w / 2 - 160, h / 2 - 40, 1.6, BRASS)}${comb(w / 2 + 170, h / 2 - 20, 1.3, CREAM)}`],
  ['Dükkanımız', '#3a1218', '#0d1a35', (w, h) => `${pole(w / 2 - 400, h / 2 - 260, 420)}${pole(w / 2 + 400, h / 2 - 260, 420)}
      <text x="${w / 2}" y="${h / 2 - 40}" text-anchor="middle" font-family="Georgia, serif" font-size="88" font-weight="700" fill="${CREAM}">ÖRNEK</text>
      <text x="${w / 2}" y="${h / 2 + 60}" text-anchor="middle" font-family="Georgia, serif" font-size="88" font-weight="700" fill="${BRASS}">BERBER</text>`],
];

async function png(buf) { return sharp(buf).png().toBuffer(); }

async function addDemoPhotos(businessId, savePhoto) {
  await savePhoto(businessId, 'logo', await png(logo()));
  await savePhoto(businessId, 'cover', await png(cover()));
  const W = 1200, H = 1200;
  for (const [caption, a, b, art] of GALLERY) {
    await savePhoto(businessId, 'gallery', await png(svg(W, H, `${bg(W, H, a, b)}${art(W, H)}${label(W, H, caption)}`)), caption);
  }
}

module.exports = { addDemoPhotos };
