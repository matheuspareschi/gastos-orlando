// Folha "Novo registro" / "Editar registro": mesmo formulário para os 4 tipos.
import * as L from '../domain/ledger.js';
import { MSG } from '../domain/messages.js';
import { parsePercent, cashbackOf } from '../domain/money.js';
import { esc, money, spoken, dayLabel, todayISO, icons } from './util.js';
import { bindMoney, setMoney } from './money-input.js';

const TYPES = [['expense', 'Gasto'], ['giftPurchase', 'Compra de gift card'], ['storePurchase', 'Compra na loja'], ['topup', 'Adicionar dólar']];
const typeLabel = (t) => TYPES.find((x) => x[0] === t)?.[1] ?? 'Saldo inicial';
const keyOf = (s) => String(s ?? '').trim().toLowerCase();

const FIELD_OF = {
  [MSG.VALOR]: 'amount', [MSG.SALDO_CONTA]: 'amount', [MSG.GIFT_MENOR_USADO]: 'amount',
  [MSG.SEM_CATEGORIA]: 'category', [MSG.SEM_NOME_GASTO]: 'name', [MSG.PERCENTUAL]: 'percent', [MSG.SEM_LOJA]: 'store',
  [MSG.SALDO_GIFT]: 'giftPart', [MSG.PARTE_GIFT]: 'giftPart', [MSG.DATA]: 'date',
};

export function createSheet({ store, saved, deleted, fail }) {
  const root = document.getElementById('sheet-root');
  const app = document.getElementById('app');
  let S = null;
  let opener = null;

  const state = () => store.getState();
  const fit = () => {
    const vv = window.visualViewport;
    if (!vv) return;
    root.style.top = `${vv.offsetTop}px`;
    root.style.height = `${vv.height}px`;
  };

  // ---------- Regras do formulário (usa o domínio, sem duplicar regra) ----------
  function availGift() {
    const card = L.giftCards(state()).find((g) => keyOf(g.store) === keyOf(S.f.store));
    return (card?.balance ?? 0) + (S.mode === 'edit' && S.orig.type === 'storePurchase' ? S.orig.giftPart : 0);
  }

  function operation() {
    const f = S.f;
    const base = { date: f.date, amount: f.amount };
    let extra = {};
    if (S.type === 'expense') extra = { name: f.name, category: f.category };
    if (S.type === 'giftPurchase') extra = { store: f.store, percentBp: parsePercent(f.percent), category: f.category };
    if (S.type === 'storePurchase') extra = { name: f.name, store: f.store, giftPart: f.giftPart ?? 0, category: f.category };
    return S.mode === 'new'
      ? (s) => L.addRecord(s, { type: S.type, ...base, ...extra })
      : (s) => L.updateRecord(s, S.id, { ...base, ...extra });
  }

  const isDirty = (name) => S.dirty.has(name) || (name === 'category' && S.dirty.has('amount'));

  function previewLines() {
    const f = S.f;
    if (f.amount == null) return [];
    const st = state();
    const before = L.balance(st) - (S.mode === 'edit' ? L.accountEffect(S.orig) : 0);
    const t = S.type;
    if (t === 'storePurchase') {
      const gp = Math.min(f.giftPart ?? 0, f.amount);
      const lines = [`Sai da conta: ${money(f.amount - gp)}`];
      if (f.store) lines.push(`Saldo do gift card ficará ${money(availGift() - gp)}`);
      return lines;
    }
    const bp = parsePercent(f.percent);
    const okPct = bp != null && bp > 0 && bp < 10000;
    const rec = { type: t === 'opening' ? 'opening' : t, amount: f.amount, percentBp: okPct ? bp : 0 };
    const lines = [];
    if (t === 'giftPurchase') lines.push(`Cashback: ${money(cashbackOf(f.amount, rec.percentBp))}`);
    lines.push(`Saldo da conta ficará ${money(before + L.accountEffect(rec))}`);
    return lines;
  }

  function refresh() {
    const f = S.f;
    if (S.type === 'storePurchase' && !f.giftPartTouched) {
      f.giftPart = Math.min(availGift(), f.amount ?? 0);
      const gi = root.querySelector('#f-giftPart');
      if (gi) setMoney(gi, f.giftPart);
    }
    const res = operation()(state());
    root.querySelectorAll('[data-err]').forEach((el) => {
      const show = !res.ok && FIELD_OF[res.error] === el.dataset.err && isDirty(el.dataset.err);
      const html = show ? `${icons.alert}<span>${esc(res.error)}</span>` : '';
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    const btn = root.querySelector('#sheet-save');
    if (btn) btn.disabled = !res.ok;
    const pv = root.querySelector('#preview');
    if (pv) pv.innerHTML = previewLines().map((l) => `<span>${esc(l)}</span>`).join('');
    const dt = root.querySelector('#date-text');
    if (dt) dt.textContent = f.date ? dayLabel(f.date) : 'Escolher';
  }

  // ---------- HTML ----------
  const err = (name) => `<div class="field-err" data-err="${name}" role="alert"></div>`;
  const chev = icons.chevron;

  function formBody() {
    const t = S.type;
    const f = S.f;
    const rows = [];
    if (t !== 'opening') {
      rows.push(S.mode === 'new'
        ? `<button class="row" data-sheet="view" data-view="type"><span>Tipo</span><span class="muted" style="display:inline-flex;align-items:center;gap:4px">${esc(typeLabel(t))}${chev}</span></button>`
        : `<div class="row"><span>Tipo</span><span class="muted">${esc(typeLabel(t))}</span></div>`);
    }
    const nameRow = `<div><label class="row"><span>Nome</span><input id="f-name" class="text-input" maxlength="60" placeholder="${t === 'expense' ? 'Ex.: Almoço' : 'Ex.: Tênis'}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" aria-label="Nome do gasto"></label>${err('name')}</div>`;
    if (t === 'expense') rows.push(nameRow);
    if (t === 'giftPurchase') {
      rows.push(`<div><label class="row"><span>Loja</span><input id="f-store" class="text-input" list="stores" placeholder="Ex.: Gap" autocomplete="off" autocapitalize="words" aria-label="Loja" ${S.mode === 'edit' ? 'readonly' : ''}></label>${err('store')}
        <datalist id="stores">${[...new Set(state().records.filter((r) => r.type === 'giftPurchase').map((r) => r.store))].map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>`);
    }
    if (t === 'storePurchase') {
      rows.push(S.mode === 'new'
        ? `<div><button class="row" data-sheet="view" data-view="store"><span>Loja</span><span class="${f.store ? '' : 'muted'}" style="display:inline-flex;align-items:center;gap:4px">${esc(f.store || 'Escolher')}${chev}</span></button>${err('store')}</div>`
        : `<div class="row"><span>Loja</span><span class="muted">${esc(f.store)}</span></div>`);
    }
    if (t === 'storePurchase') rows.push(nameRow);
    rows.push(`<div><div class="big-field"><div class="field-label">${t === 'storePurchase' ? 'Valor total' : 'Valor'}</div><input id="f-amount" class="money-input" placeholder="US$ 0,00" aria-label="${t === 'storePurchase' ? 'Valor total' : 'Valor'}"></div>${err('amount')}</div>`);
    if (t === 'giftPurchase') {
      rows.push(`<div><label class="row"><span>Percentual de cashback</span><span style="display:inline-flex;align-items:center;gap:4px;width:40%"><input id="f-percent" class="text-input" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="Percentual de cashback, de 0 a 100 por cento"><span aria-hidden="true">%</span></span></label>${err('percent')}</div>`);
    }
    if (t === 'storePurchase') {
      rows.push(`<div><label class="row"><span>Pago com gift card</span><span style="width:45%"><input id="f-giftPart" class="text-input" placeholder="US$ 0,00" aria-label="Pago com gift card"></span></label>${err('giftPart')}</div>`);
    }
    if (t !== 'topup' && t !== 'opening') {
      rows.push(`<div><button class="row" data-sheet="view" data-view="category"><span>Categoria</span><span class="${f.category ? '' : 'muted'}" style="display:inline-flex;align-items:center;gap:4px">${esc(f.category || 'Escolher')}${chev}</span></button>${err('category')}</div>`);
    }
    rows.push(`<div><div class="row"><span>Data</span><span class="date-field muted"><span id="date-text"></span><input id="f-date" type="date" aria-label="Data" value="${esc(f.date)}"></span></div>${err('date')}</div>`);
    const hint = t === 'storePurchase' && S.mode === 'new' && L.activeGiftCards(state()).length === 0
      ? `<p class="preview"><span>${MSG.SEM_GIFT} com saldo. Use "Gasto" para compras sem gift card.</span></p>` : '';
    const del = S.mode === 'edit' && t !== 'opening'
      ? '<button class="btn danger" data-sheet="delete" style="margin-top:16px">Apagar registro</button>' : '';
    return `<div class="group">${rows.join('')}</div>${hint}<div class="preview" id="preview" aria-live="polite"></div>${del}`;
  }

  function picker(title, items, selected, kind) {
    return `<div class="sheet-head"><button class="left" data-sheet="view" data-view="form">Voltar</button><h2 id="sheet-title">${esc(title)}</h2><span></span></div>
      <div class="sheet-body"><div class="group">${items.length ? items.map((it) => `<button class="row" data-sheet="choose" data-kind="${kind}" data-value="${esc(it.value)}"><span class="name">${esc(it.label)}</span>${it.extra ? `<span class="muted">${esc(it.extra)}</span>` : ''}${it.value === selected ? icons.check.replace('<svg', '<svg class="pick-check"') : ''}</button>`).join('') : `<div class="row"><span class="muted">${MSG.SEM_GIFT} com saldo</span></div>`}</div></div>`;
  }

  function render() {
    let html;
    if (S.view === 'type') html = picker('Tipo', TYPES.map(([v, l]) => ({ value: v, label: l })), S.type, 'type');
    else if (S.view === 'category') html = picker('Categoria', state().categories.map((c) => ({ value: c, label: c })), S.f.category, 'category');
    else if (S.view === 'store') html = picker('Loja', L.activeGiftCards(state()).map((g) => ({ value: g.store, label: g.store, extra: money(g.balance) })), S.f.store, 'store');
    else {
      const title = S.mode === 'new' ? 'Novo registro' : S.type === 'opening' ? 'Saldo inicial' : 'Editar registro';
      html = `<div class="sheet-head"><button class="left" data-sheet="close">Cancelar</button><h2 id="sheet-title">${title}</h2><span></span></div>
        <div class="sheet-body">${formBody()}</div>
        <div class="sheet-foot"><button id="sheet-save" class="btn" data-sheet="save" disabled>Salvar</button></div>`;
    }
    root.innerHTML = `<div class="backdrop" data-sheet="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">${html}</div>`;
    if (S.view === 'form') wireForm();
  }

  function wireForm() {
    const f = S.f;
    const amount = root.querySelector('#f-amount');
    setMoney(amount, f.amount);
    bindMoney(amount, (c) => { f.amount = c; S.dirty.add('amount'); refresh(); });
    const gp = root.querySelector('#f-giftPart');
    if (gp) {
      setMoney(gp, f.giftPart);
      bindMoney(gp, (c) => { f.giftPart = c ?? 0; f.giftPartTouched = true; S.dirty.add('giftPart'); refresh(); });
    }
    const st = root.querySelector('#f-store');
    if (st) {
      st.value = f.store;
      st.addEventListener('input', () => {
        f.store = st.value;
        S.dirty.add('store');
        if (S.mode === 'new' && !S.dirty.has('percent')) {
          const last = [...state().records].reverse().find((r) => r.type === 'giftPurchase' && keyOf(r.store) === keyOf(f.store));
          f.percent = last ? String(last.percentBp / 100).replace('.', ',') : '';
          root.querySelector('#f-percent').value = f.percent;
        }
        refresh();
      });
    }
    const nm = root.querySelector('#f-name');
    if (nm) {
      nm.value = f.name;
      nm.addEventListener('input', () => { f.name = nm.value; S.dirty.add('name'); refresh(); });
    }
    const pc = root.querySelector('#f-percent');
    if (pc) {
      pc.value = f.percent;
      pc.addEventListener('input', () => { f.percent = pc.value; S.dirty.add('percent'); refresh(); });
    }
    const dt = root.querySelector('#f-date');
    dt.addEventListener('input', () => { f.date = dt.value; S.dirty.add('date'); refresh(); });
    refresh();
    amount.focus();
  }

  // ---------- Ações ----------
  function close() {
    S = null;
    root.hidden = true;
    root.innerHTML = '';
    app.inert = false;
    window.visualViewport?.removeEventListener('resize', fit);
    window.visualViewport?.removeEventListener('scroll', fit);
    opener?.focus?.({ preventScroll: true });
  }

  function open(record = null) {
    opener = document.activeElement;
    const edit = !!record;
    S = {
      mode: edit ? 'edit' : 'new', id: record?.id, orig: record, type: record?.type ?? 'expense', view: 'form',
      dirty: new Set(),
      f: {
        amount: record?.amount ?? null, name: record?.name ?? '', category: record?.category ?? '', date: record?.date ?? todayISO(),
        store: record?.store ?? '', giftPart: record?.giftPart ?? null, giftPartTouched: edit,
        percent: record?.percentBp ? String(record.percentBp / 100).replace('.', ',') : '',
      },
    };
    app.inert = true;
    root.hidden = false;
    fit();
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    render();
  }

  function selectType(v) {
    S.type = v;
    S.f.giftPartTouched = false;
    if (v === 'storePurchase') {
      const cards = L.activeGiftCards(state());
      if (!cards.some((c) => keyOf(c.store) === keyOf(S.f.store))) S.f.store = cards.length === 1 ? cards[0].store : '';
    }
  }

  function messageFor() {
    const a = money(S.f.amount);
    if (S.mode === 'edit') return 'Registro atualizado';
    return { expense: `Gasto de ${a} registrado`, giftPurchase: `Compra de gift card de ${a} registrada`, storePurchase: `Compra na loja de ${a} registrada`, topup: `${a} adicionados à conta` }[S.type];
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sheet]');
    if (!el || !S) return;
    const act = el.dataset.sheet;
    if (act === 'close') return close();
    if (act === 'view') {
      S.view = el.dataset.view;
      render();
      return;
    }
    if (act === 'choose') {
      const { kind, value } = el.dataset;
      if (kind === 'type') selectType(value);
      if (kind === 'category') { S.f.category = value; S.dirty.add('category'); }
      if (kind === 'store') { S.f.store = value; S.f.giftPartTouched = false; S.dirty.add('store'); }
      S.view = 'form';
      render();
      return;
    }
    if (act === 'save') {
      const res = store.run(operation());
      if (!res.ok) { fail(res.error); refresh(); return; }
      const text = messageFor();
      close();
      saved(text);
      return;
    }
    if (act === 'delete') {
      const res = store.run((s) => L.deleteRecord(s, S.id));
      if (!res.ok) { fail(res.error); return; }
      close();
      deleted();
    }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S) close(); });

  return { open, isOpen: () => S !== null, close };
}
