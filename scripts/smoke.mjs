// Teste de fumaça no navegador (Playwright). Uso: node scripts/smoke.mjs [pasta-de-capturas]
// Sobe um servidor estático temporário, percorre os fluxos principais e salva capturas de tela.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const shots = process.argv[2] ?? path.join(root, '.shots');
fs.mkdirSync(shots, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const errors = [];
async function session(colorScheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, locale: 'pt-BR' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return page;
}
const type = async (page, sel, digits) => { await page.click(sel); await page.keyboard.type(digits); };
const shot = async (page, name) => { await page.waitForTimeout(450); return page.screenshot({ path: path.join(shots, `${name}.png`) }); };
const text = (page, sel) => page.locator(sel).first().innerText();

const page = await session('light');
await page.goto(url);

// 1. Saldo inicial
assert.equal(await page.locator('#opening-go').isDisabled(), true);
await type(page, '#opening-amount', '0');
assert.match(await text(page, '#opening-err'), /Informe um valor maior que zero/);
await page.fill('#opening-amount', '');
await type(page, '#opening-amount', '103200');
assert.equal(await page.inputValue('#opening-amount'), 'US$ 1.032,00');
await shot(page, '1-saldo-inicial');
await page.click('#opening-go');
assert.match(await text(page, '.cash-row'), /US\$\s1\.032,00/);

// 2. Gasto
await page.click('#fab');
await shot(page, '2-folha-gasto-vazia');
await page.keyboard.type('1800');
assert.equal(await page.locator('#sheet-save').isDisabled(), true); // sem nome, Salvar fica desabilitado
await page.fill('#f-name', '  ');
assert.match(await text(page, '[data-err="name"]'), /Informe o nome do gasto/);
await page.fill('#f-name', 'Almoço');
await page.click('#sheet-root >> text=Categoria');
await page.click('#sheet-root >> text=Comida');
await shot(page, '3-folha-gasto');
await page.click('#sheet-save');
assert.match(await text(page, '#toast'), /Gasto de US\$\s18,00 registrado/);
assert.match(await text(page, '.cash-row'), /1\.014,00/);

// 3. Compra de gift card (Gap 50 a 7% em Roupas)
await page.click('#fab');
await page.click('#sheet-root >> text=Tipo');
await page.click('#sheet-root >> text=Compra de gift card');
await page.keyboard.type('5000');
await page.fill('#f-store', 'Gap');
await page.fill('#f-percent', '7');
await page.click('#sheet-root >> text=Categoria');
await page.click('#sheet-root >> text=Roupas');
assert.match(await text(page, '#preview'), /Cashback: US\$\s3,50/);
await shot(page, '4-folha-gift');
await page.click('#sheet-save');
await page.waitForSelector('#sheet-root', { state: 'hidden' });

// 4. Compra na loja: US$ 120 com 50 do gift card? (saldo do gift é 50; testa recusa de parte maior)
await page.click('#fab');
await page.click('#sheet-root >> text=Tipo');
await page.click('#sheet-root >> text=Compra na loja');
await page.keyboard.type('12000');
await page.fill('#f-name', 'Tênis');
await page.click('#sheet-root >> text=Categoria');
await page.click('#sheet-root >> text=Roupas');
assert.equal(await page.inputValue('#f-giftPart'), 'US$ 50,00'); // o menor entre saldo do gift card e total
assert.match(await text(page, '#preview'), /Sai da conta: US\$\s70,00/);
await shot(page, '5-folha-loja');
await page.fill('#f-giftPart', '');
await type(page, '#f-giftPart', '6000');
assert.match(await text(page, '[data-err="giftPart"]'), /Saldo do gift card insuficiente/);
assert.equal(await page.locator('#sheet-save').isDisabled(), true);
await page.fill('#f-giftPart', '');
await type(page, '#f-giftPart', '5000');
await page.click('#sheet-save');
await page.waitForSelector('#sheet-root', { state: 'hidden' });

// 5. Início, Histórico, Gift cards
await shot(page, '6-inicio');
await page.click('.cash-row');
assert.match(await text(page, '.cash-row'), /Em caixa \+ gift cards/);
await shot(page, '6b-inicio-com-gift');
await page.click('.cat-row >> text=Roupas');
assert.match(await text(page, 'h1'), /Histórico/);
assert.equal(await page.locator('.chip[aria-pressed="true"]').innerText(), 'Roupas');
await shot(page, '7-historico-filtrado');
await page.click('.chip >> text=Todas');
await page.click('.chip >> text=Viagem');
assert.match(await text(page, '.empty'), /Nenhum registro nesta categoria/);
await page.click('.chip >> text=Todas');
assert.ok(await page.locator('.slide .title >> text=Almoço').count() >= 1);
assert.ok(await page.locator('.slide .title >> text=Tênis').count() >= 1);
await shot(page, '8-historico');
await page.click('.tab >> text=Gift cards');
await shot(page, '9-gift-cards');
await page.click('[data-seg="todos"]');
await page.click('.row >> text=Gap');
await shot(page, '10-gift-detalhe');

// 6. Apagar saldo inicial recusado; apagar gasto com Desfazer
await page.click('.tab >> text=Histórico');
await page.click('.slide >> text=Saldo inicial');
assert.equal(await page.locator('[data-sheet="delete"]').count(), 0);
await page.click('.sheet-head .left');
await page.click('.slide >> text=Comida');
await page.click('[data-sheet="delete"]');
assert.match(await text(page, '#toast'), /Registro apagado/);
await page.click('#toast button');
assert.equal(await page.locator('.slide >> text=Comida').count(), 1);

// 6b. Deslizar para a esquerda apaga na hora (gesto de toque)
await page.evaluate(() => {
  const slide = [...document.querySelectorAll('.swipe')].find((r) => r.textContent.includes('Comida')).querySelector('.slide');
  const mk = (x) => new Touch({ identifier: 1, target: slide, clientX: x, clientY: 300 });
  const fire = (type, x) => slide.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [mk(x)], changedTouches: [mk(x)] }));
  fire('touchstart', 300); fire('touchmove', 250); fire('touchmove', 120); fire('touchend', 120);
});
assert.match(await text(page, '#toast'), /Registro apagado/);
assert.equal(await page.locator('.slide >> text=Comida').count(), 0);
await page.click('#toast button');
assert.equal(await page.locator('.slide >> text=Comida').count(), 1);

// 7. Ajustes: orçamento e categorias
await page.click('.tab >> text=Início');
await page.click('[aria-label="Ajustes"]');
await page.click('text=Orçamento limite');
await type(page, '#budget-amount', '80000');
await shot(page, '11-orcamento');
await page.click('#budget-save');
assert.match(await text(page, 'h1'), /Ajustes/);
await page.click('.tab >> text=Início');
assert.match(await text(page, '.budget'), /Resta do orçamento/);
await shot(page, '12-inicio-orcamento');
await page.click('[aria-label="Ajustes"]');
await page.click('text=Categorias');
await page.click('[aria-label="Nova categoria"]');
await page.fill('#category-name', 'comida');
await page.click('text=Adicionar');
assert.match(await text(page, '#category-err'), /Essa categoria já existe/);
await page.fill('#category-name', 'Souvenirs');
await page.click('text=Adicionar');
await shot(page, '13-categorias');
await page.click('[aria-label="Apagar categoria Comida"]');
assert.match(await text(page, '#toast'), /Essa categoria tem registros e não pode ser apagada/);

// 8. Persistência: recarregar mantém tudo
await page.reload();
assert.match(await text(page, 'h1'), /Viagem EUA/);

// 8b. O aviso "Desfazer" some depois de cerca de 4 s e a alteração continua valendo
await page.click('.tab >> text=Histórico');
await page.click('.slide >> text=Comida');
await page.click('[data-sheet="delete"]');
assert.match(await text(page, '#toast'), /Registro apagado/);
await page.waitForTimeout(4400);
assert.equal(await page.locator('#toast').isHidden(), true);
assert.equal(await page.locator('.slide >> text=Comida').count(), 0);

// 8c. Offline: depois do primeiro acesso o app abre sem rede, com os mesmos dados
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); // já controlado pelo service worker
await page.evaluate(() => navigator.serviceWorker.ready);
await page.context().setOffline(true);
await page.reload();
assert.match(await text(page, 'h1'), /Viagem EUA/);
assert.match(await text(page, '.cash-row'), /US\$/);
await page.click('.tab >> text=Gift cards');
assert.match(await text(page, 'h1'), /Gift cards/);
await shot(page, '15-offline');
await page.context().setOffline(false);

// 9. Tema escuro
const dark = await session('dark');
await dark.goto(url);
await type(dark, '#opening-amount', '103200');
await dark.click('#opening-go');
await dark.click('#fab');
await dark.keyboard.type('1800');
await dark.fill('#f-name', 'Almoço');
await dark.click('#sheet-root >> text=Categoria');
await dark.click('#sheet-root >> text=Comida');
await dark.click('#sheet-save');
await dark.waitForSelector('#sheet-root', { state: 'hidden' });
await shot(dark, '14-inicio-escuro');

await browser.close();
server.close();
if (errors.length) { console.error('Erros no console:', errors); process.exit(1); }
console.log('Fumaça OK. Capturas em', shots);
