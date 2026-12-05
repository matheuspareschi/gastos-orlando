// Gera os ícones do app a partir de um desenho vetorial. Uso: node scripts/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.resolve(import.meta.dirname, '..', 'icons');

// `scale` encolhe o desenho para a "zona segura" dos ícones maskable (Android).
const svg = (scale = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3D9BFF"/><stop offset="1" stop-color="#0057D9"/></linearGradient>
    <linearGradient id="gl" gradientUnits="userSpaceOnUse" x1="0" y1="176" x2="0" y2="848"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCEBFF"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    <g fill="none" stroke="url(#gl)" stroke-linecap="round" stroke-linejoin="round">
      <path stroke-width="76" d="M652 372C652 296 586 262 512 262C432 262 372 304 372 372C372 442 430 474 512 506C594 538 652 574 652 650C652 722 590 762 512 762C434 762 372 722 372 650"/>
      <path stroke-width="62" d="M512 176V848"/>
    </g>
    <!-- aviãozinho: a viagem -->
    <path fill="#FFFFFF" fill-opacity=".92" transform="translate(758 214) rotate(40) scale(.8)" d="M0 -60 C14 -60 22 -48 22 -34 L22 -10 L110 38 L110 62 L22 36 L22 78 L48 98 L48 118 L0 104 L-48 118 L-48 98 L-22 78 L-22 36 L-110 62 L-110 38 L-22 -10 L-22 -34 C-22 -48 -14 -60 0 -60 Z"/>
  </g>
</svg>`;

fs.writeFileSync(path.join(out, 'icon.svg'), svg(1));
const browser = await chromium.launch();
const page = await browser.newPage();
const png = async (name, size, scale) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${svg(scale).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: path.join(out, name), clip: { x: 0, y: 0, width: size, height: size }, omitBackground: false });
};
await png('icon-180.png', 180, 1);          // apple-touch-icon (iPhone)
await png('icon-192.png', 192, 1);
await png('icon-512.png', 512, 1);
await png('icon-maskable-512.png', 512, 0.8); // desenho dentro de 80% para máscaras
await browser.close();
console.log('Ícones gerados em', out);
