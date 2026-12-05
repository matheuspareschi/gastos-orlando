import { formatUSD } from '../domain/money.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** US$ 1.032,00 com espaço que não quebra entre "US$" e o número. */
export const money = (cents) => formatUSD(cents).replace(' ', ' ');
export const entry = (cents) => `+ ${money(cents)}`;
export const exit = (cents) => `− ${money(cents)}`;

/** Valor por extenso para leitor de tela. */
export function spoken(cents) {
  const a = Math.abs(cents);
  const d = Math.floor(a / 100);
  const c = a % 100;
  const parts = [`${d} ${d === 1 ? 'dólar' : 'dólares'}`];
  if (c) parts.push(`${c} ${c === 1 ? 'centavo' : 'centavos'}`);
  return (cents < 0 ? 'menos ' : '') + parts.join(' e ');
}

const pad = (n) => String(n).padStart(2, '0');
export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "Hoje", "Ontem" ou "3 dez" (com o ano se não for o atual). */
export function dayLabel(iso, today = todayISO()) {
  if (iso === today) return 'Hoje';
  const [ty, tm, td] = today.split('-').map(Number);
  if (iso === todayISO(new Date(ty, tm - 1, td - 1))) return 'Ontem';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES[m - 1]}${y !== ty ? ` ${y}` : ''}`;
}

export const percentText = (bp) => `${String(bp / 100).replace('.', ',')}%`;

/** Vibração leve de confirmação (Android: vibrate; iOS 17.4+: interruptor nativo). */
export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(10); return; }
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-100px;top:0;opacity:0;pointer-events:none';
    label.innerHTML = '<input type="checkbox" switch>';
    document.body.append(label);
    label.click();
    setTimeout(() => label.remove(), 150);
  } catch { /* opcional */ }
}

const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extra}>${body}</svg>`;
export const icons = {
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.5"'),
  home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  gift: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8c-2.5 0-4-1-4-2.5S9 3 10.5 3C12 3 12 5 12 8zM12 8c2.5 0 4-1 4-2.5S15 3 13.5 3C12 3 12 5 12 8z"/>'),
  chevron: svg('<path d="M9 6l6 6-6 6"/>', 'class="chev"'),
  back: svg('<path d="M15 6l-6 6 6 6"/>'),
  updown: svg('<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>', 'class="updown"'),
  out: svg('<path d="M7 17L17 7M8 7h9v9"/>'),
  in: svg('<path d="M17 7L7 17M16 17H7V8"/>'),
  store: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 12h18M12 7v13M8 7c0-2 1.5-3 4-3s4 1 4 3"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>'),
  alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'),
  trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  receipt: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
};
