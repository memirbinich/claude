'use strict';
// Draws the panel app icons (public/icons). Run once: node scripts/make-icons.js
const path = require('node:path');
const sharp = require('sharp');
const out = path.join(__dirname, '..', 'public', 'icons');
const RED = '#c8102e', NAVY = '#1d3f8f', BRASS = '#c9a45c', INK = '#121214';
const icon = (pad) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><pattern id="st" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<rect width="12" height="48" fill="${RED}"/><rect x="12" width="12" height="48" fill="#fff"/><rect x="24" width="12" height="48" fill="${NAVY}"/><rect x="36" width="12" height="48" fill="#fff"/></pattern></defs>
<rect width="512" height="512" rx="${pad ? 0 : 110}" fill="${INK}"/>
<g transform="translate(256 256) scale(${pad ? 0.72 : 1}) translate(-256 -256)">
<rect x="196" y="92" width="120" height="34" rx="14" fill="${BRASS}"/>
<rect x="210" y="126" width="92" height="260" rx="10" fill="url(#st)"/>
<rect x="196" y="386" width="120" height="34" rx="14" fill="${BRASS}"/>
</g></svg>`);
const badge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round">
<circle cx="22" cy="52" r="9"/><circle cx="50" cy="52" r="9"/><path d="M28 45 L52 10 M44 45 L20 10"/></g></svg>`);
(async () => {
  await sharp(icon(false)).resize(192, 192).png().toFile(path.join(out, 'icon-192.png'));
  await sharp(icon(false)).png().toFile(path.join(out, 'icon-512.png'));
  await sharp(icon(true)).png().toFile(path.join(out, 'icon-maskable-512.png'));
  await sharp(icon(true)).resize(180, 180).png().toFile(path.join(out, 'apple-touch-icon.png'));
  await sharp(badge).png().toFile(path.join(out, 'badge-72.png'));
  console.log('ikonlar hazır');
})();
