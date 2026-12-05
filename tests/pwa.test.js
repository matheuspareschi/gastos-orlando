// Garante que o service worker guarda todos os arquivos do app e que o manifest aponta para ícones existentes.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

describe('PWA', () => {
  const sw = read('sw.js');
  const cached = new Set([...sw.matchAll(/^\s+'([^']+)',?$/gm)].map((m) => m[1]));

  it('o service worker guarda todo arquivo de src/, css/ e icons/ usado pelo app', () => {
    const files = [...walk('src'), ...walk('css'), ...walk('icons')];
    for (const f of files) assert.ok(cached.has(f), `${f} não está na lista do sw.js`);
    for (const f of cached) if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), `${f} está no sw.js mas não existe`);
  });
  it('o sw.js tem o marcador de versão trocado no deploy', () => {
    assert.match(sw, /const VERSION = '__BUILD__'/);
  });
  it('o manifest é válido e os ícones existem', () => {
    const m = JSON.parse(read('manifest.webmanifest'));
    assert.equal(m.display, 'standalone');
    assert.equal(m.start_url, './');
    for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, i.src)), i.src);
    assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  });
  it('o index.html liga manifest, apple-touch-icon e modo standalone do iOS', () => {
    const html = read('index.html');
    assert.match(html, /rel="manifest"/);
    assert.match(html, /rel="apple-touch-icon"/);
    assert.match(html, /apple-mobile-web-app-capable/);
    assert.match(html, /viewport-fit=cover/);
  });
  it('os caminhos do app são relativos (funciona em /gastos-orlando/)', () => {
    const html = read('index.html');
    assert.doesNotMatch(html, /(href|src)="\//);
  });
});
