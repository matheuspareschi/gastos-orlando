import { esc, icons } from './util.js';

const UNDO_MS = 4000;
let timer = null;

function el() { return document.getElementById('toast'); }

export function hideToast() {
  clearTimeout(timer);
  const t = el();
  t.hidden = true;
  t.innerHTML = '';
}

/** Aviso "… · Desfazer" por cerca de 4 s. `onExpire` fecha a janela de desfazer. */
export function showUndo(text, { onUndo, onExpire }) {
  const t = el();
  clearTimeout(timer);
  t.className = `toast${document.getElementById('sheet-root').hidden ? '' : ' com-folha'}`;
  t.setAttribute('role', 'status');
  t.setAttribute('aria-live', 'polite');
  t.innerHTML = `<span class="msg">${esc(text)}</span><button type="button" data-toast="undo">Desfazer</button>`;
  t.hidden = false;
  t.querySelector('button').onclick = () => { hideToast(); onUndo(); };
  timer = setTimeout(() => { hideToast(); onExpire(); }, UNDO_MS);
}

/** Recusa: texto exato da regra, com ícone (nada depende só de cor). */
export function showError(text) {
  const t = el();
  clearTimeout(timer);
  t.className = `toast${document.getElementById('sheet-root').hidden ? '' : ' com-folha'}`;
  t.setAttribute('role', 'alert');
  t.removeAttribute('aria-live');
  t.innerHTML = `<span class="msg">${icons.alert}<span>${esc(text)}</span></span>`;
  t.hidden = false;
  timer = setTimeout(hideToast, 5000);
}
