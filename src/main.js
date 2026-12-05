import * as L from './domain/ledger.js';
import { createStore } from './storage/store.js';
import * as UI from './ui/screens.js';
import { createSheet } from './ui/sheet.js';
import { bindMoney, setMoney } from './ui/money-input.js';
import { showUndo, showError, hideToast } from './ui/toast.js';
import { haptic, icons, todayISO } from './ui/util.js';

let storage;
try {
  storage = window.localStorage;
  storage.getItem('x');
} catch {
  storage = { getItem: () => null, setItem() { throw new Error('indisponível'); } };
}
const store = createStore(storage);

const ui = { tab: 'inicio', route: null, filter: null, giftSeg: 'ativos', giftStore: null, cashExpanded: false, newCategory: false, budgetCents: null };
const $screen = document.getElementById('screen');
const $fab = document.getElementById('fab');
const $tabbar = document.getElementById('tabbar');
$fab.innerHTML = icons.plus;

const TABS = [['inicio', 'Início', icons.home], ['historico', 'Histórico', icons.clock], ['gift', 'Gift cards', icons.gift]];

function undoable(text) {
  haptic();
  showUndo(text, {
    onUndo: () => { store.undo(); haptic(); render(); },
    onExpire: () => store.clearUndo(),
  });
}

const sheet = createSheet({
  store,
  saved: (text) => { undoable(text); render(); },
  deleted: () => { undoable('Registro apagado'); render(); },
  fail: (msg) => showError(msg),
});

// ---------- Renderização ----------
let lastKey = '';
function screenHTML(s) {
  if (!L.hasOpening(s)) return { key: 'onboarding', html: UI.onboarding(), tabs: false };
  if (ui.route === 'settings') return { key: 'settings', html: UI.settings(s), tabs: true };
  if (ui.route === 'budget') return { key: 'budget', html: UI.budgetScreen(s), tabs: true };
  if (ui.route === 'categories') return { key: 'categories', html: UI.categoriesScreen(s, ui), tabs: true };
  if (ui.tab === 'gift' && ui.giftStore) {
    const html = UI.giftDetail(s, ui);
    if (html) return { key: 'gift-detail', html, tabs: true };
    ui.giftStore = null;
  }
  if (ui.tab === 'historico') return { key: 'historico', html: UI.historyScreen(s, ui), tabs: true };
  if (ui.tab === 'gift') return { key: 'gift', html: UI.giftCardsScreen(s, ui), tabs: true };
  return { key: 'inicio', html: UI.home(s, ui), tabs: true };
}

function render() {
  const s = store.getState();
  const { key, html, tabs } = screenHTML(s);
  const keep = key === lastKey ? $screen.scrollTop : 0;
  $screen.innerHTML = html;
  $screen.classList.toggle('no-tabs', !tabs);
  $screen.scrollTop = keep;
  lastKey = key;
  $fab.hidden = !tabs;
  $tabbar.hidden = !tabs;
  $tabbar.innerHTML = TABS.map(([id, label, icon]) => `<button class="tab" data-action="tab" data-tab="${id}" ${ui.tab === id && !ui.route ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></button>`).join('');
  bindScreen(key);
}

function bindScreen(key) {
  if (key === 'onboarding') {
    const input = document.getElementById('opening-amount');
    const go = document.getElementById('opening-go');
    const err = document.getElementById('opening-err');
    bindMoney(input, (c) => {
      const bad = c == null || c <= 0;
      go.disabled = bad;
      err.innerHTML = bad ? `${icons.alert}<span>Informe um valor maior que zero</span>` : '';
    });
    input.focus();
    go.onclick = () => {
      const cents = Number(input.value.replace(/\D/g, ''));
      const res = store.run((st) => L.setOpeningBalance(st, { amount: cents, date: todayISO() }));
      if (!res.ok) { err.innerHTML = `${icons.alert}<span>${res.error}</span>`; return; }
      store.clearUndo();
      haptic();
      ui.tab = 'inicio';
      render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
    };
  }
  if (key === 'budget') {
    const input = document.getElementById('budget-amount');
    const save = document.getElementById('budget-save');
    const err = document.getElementById('budget-err');
    const current = store.getState().budget;
    ui.budgetCents = current;
    setMoney(input, current);
    save.disabled = current == null;
    bindMoney(input, (c) => {
      ui.budgetCents = c;
      const bad = c == null || c <= 0;
      save.disabled = bad;
      err.innerHTML = bad ? `${icons.alert}<span>Informe um valor maior que zero</span>` : '';
    });
  }
  if (key === 'categories' && ui.newCategory) document.getElementById('category-name')?.focus();
}

// ---------- Ações (delegação de eventos) ----------
let swipeMoved = false;

function deleteRecordById(id) {
  const res = store.run((s) => L.deleteRecord(s, id));
  if (!res.ok) return showError(res.error);
  undoable('Registro apagado');
  render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
}

function deleteCategoryByName(name) {
  const res = store.run((s) => L.deleteCategory(s, name));
  if (!res.ok) return showError(res.error);
  if (ui.filter === name) ui.filter = null;
  undoable('Categoria apagada');
  render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
}

const actions = {
  tab: ({ tab }) => { ui.tab = tab; ui.route = null; ui.giftStore = null; ui.newCategory = false; render(); $screen.scrollTop = 0; },
  new: () => { hideToast(); store.clearUndo(); sheet.open(); },
  start: () => {},
  edit: ({ id }) => {
    const rec = store.getState().records.find((r) => r.id === Number(id));
    if (rec) { hideToast(); store.clearUndo(); sheet.open(rec); }
  },
  'toggle-cash': () => { ui.cashExpanded = !ui.cashExpanded; render(); },
  'open-settings': () => { ui.route = 'settings'; render(); $screen.scrollTop = 0; },
  'open-category': ({ cat }) => { ui.tab = 'historico'; ui.route = null; ui.filter = cat; render(); $screen.scrollTop = 0; },
  filter: ({ cat }) => { ui.filter = cat || null; render(); },
  'gift-seg': ({ seg }) => { ui.giftSeg = seg; render(); },
  'gift-detail': ({ store: name }) => { ui.giftStore = name; render(); $screen.scrollTop = 0; },
  go: ({ route }) => { ui.route = route; ui.newCategory = false; render(); $screen.scrollTop = 0; },
  back: () => {
    if (ui.route === 'budget' || ui.route === 'categories') ui.route = 'settings';
    else if (ui.route === 'settings') ui.route = null;
    else if (ui.giftStore) ui.giftStore = null;
    ui.newCategory = false;
    render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
  },
  'save-budget': () => {
    const res = store.run((s) => L.setBudget(s, ui.budgetCents));
    if (!res.ok) return showError(res.error);
    ui.route = 'settings';
    undoable('Orçamento salvo');
    render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
  },
  'remove-budget': () => {
    store.run((s) => L.removeBudget(s));
    ui.route = 'settings';
    undoable('Orçamento removido');
    render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
  },
  'toggle-new-category': () => { ui.newCategory = !ui.newCategory; render(); },
  'add-category': () => {
    const input = document.getElementById('category-name');
    const err = document.getElementById('category-err');
    const res = store.run((s) => L.addCategory(s, input.value));
    if (!res.ok) { err.innerHTML = `${icons.alert}<span>${res.error}</span>`; return; }
    ui.newCategory = false;
    undoable('Categoria criada');
    render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
  },
  'delete-category': ({ cat }) => deleteCategoryByName(cat),
};

document.addEventListener('click', (e) => {
  if (e.target.closest('#sheet-root')) return;
  const el = e.target.closest('[data-action]');
  if (!el || swipeMoved) return;
  actions[el.dataset.action]?.(el.dataset);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'category-name') actions['add-category']();
});

// ---------- Deslizar para a esquerda apaga na hora ----------
(() => {
  let row = null;
  let slide = null;
  let x0 = 0;
  let y0 = 0;
  let dx = 0;
  let locked = null;
  $screen.addEventListener('touchstart', (e) => {
    row = e.target.closest('.swipe');
    if (!row) return;
    slide = row.querySelector('.slide');
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
    dx = 0;
    locked = null;
    swipeMoved = false;
  }, { passive: true });
  $screen.addEventListener('touchmove', (e) => {
    if (!row) return;
    const mx = e.touches[0].clientX - x0;
    const my = e.touches[0].clientY - y0;
    if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    if (locked !== 'x') return;
    dx = Math.min(0, mx);
    swipeMoved = true;
    slide.classList.add('dragging');
    slide.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  const end = () => {
    if (!row) return;
    const done = locked === 'x' && dx < -100;
    slide.classList.remove('dragging');
    slide.style.transform = '';
    const r = row;
    row = null;
    if (done) {
      if (r.dataset.swipe) deleteRecordById(Number(r.dataset.swipe));
      else if (r.dataset.swipeCat) deleteCategoryByName(r.dataset.swipeCat);
    }
    setTimeout(() => { swipeMoved = false; }, 50);
  };
  $screen.addEventListener('touchend', end);
  $screen.addEventListener('touchcancel', end);
})();

if (store.loadStatus === 'corrupt') showError('Os dados salvos estavam ilegíveis. Uma cópia foi guardada no aparelho.');
if (store.loadStatus === 'unavailable') showError('Armazenamento do navegador indisponível: nada será salvo.');
render();

// Pede ao navegador para não apagar os dados do app por falta de uso (o Safari pode ignorar).
navigator.storage?.persist?.().catch(() => {});

// Funciona sem internet: service worker (exige HTTPS ou localhost).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
