// Telas: cada função recebe o estado do domínio e devolve HTML (tudo escapado).
import * as L from '../domain/ledger.js';
import { MSG } from '../domain/messages.js';
import { esc, money, entry, exit, spoken, dayLabel, percentText, icons, todayISO } from './util.js';

const valAttr = (cents) => `aria-label="${spoken(cents)}"`;
const chev = icons.chevron;

export function onboarding() {
  return `
    <h1 class="page-title">Saldo inicial</h1>
    <p class="secondary" style="margin-top:8px">Quanto você tem na conta Inter Global Account agora?</p>
    <div class="prefix-field"><input id="opening-amount" class="money-input" placeholder="US$ 0,00" aria-label="Saldo inicial em dólares" aria-describedby="opening-err"></div>
    <div id="opening-err" class="field-err outside-err" role="alert"></div>
    <div class="footer-fixed"><button id="opening-go" class="btn" data-action="start" disabled>Começar</button></div>`;
}

function bar(ratio, over) {
  return `<div class="bar${over ? ' cheia' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}"><i style="width:${Math.round(ratio * 100)}%"></i></div>`;
}

export function home(s, ui) {
  const cash = L.balance(s);
  const cards = L.activeGiftCards(s);
  const expanded = ui.cashExpanded;
  const shown = expanded ? L.cashPlusGiftCards(s) : cash;
  const label = expanded ? 'Em caixa + gift cards' : 'Em caixa';
  const net = L.netSpent(s);
  const cashback = L.cashbackTotal(s);
  const b = L.budgetStatus(s);
  const cats = L.categoryTotals(s).filter((c) => c.total > 0);
  const max = cats[0]?.total || 1;
  const onlyOpening = s.records.length <= 1;

  const cashList = expanded
    ? `<div class="group tight" aria-label="Gift cards com saldo">${cards.length
      ? cards.map((g) => `<div class="row"><span class="name">${esc(g.store)}</span><span class="val" ${valAttr(g.balance)}>${money(g.balance)}</span></div>`).join('')
      : `<div class="row"><span class="muted">${MSG.SEM_GIFT}</span></div>`}</div>`
    : '';

  let budget = '';
  if (b) {
    budget = b.exceededBy > 0
      ? `<section class="group budget">${`<div class="budget-over" role="status">${icons.alert}<span>${esc(b.message)}</span></div>`}${bar(1, true)}</section>`
      : `<section class="group budget"><div class="row"><span>Resta do orçamento</span><strong class="val" ${valAttr(b.remaining)}>${money(b.remaining)}</strong></div>${bar(b.ratio, false)}</section>`;
  }

  const catHtml = cats.length
    ? `<section class="group">${cats.map((c) => `<button class="cat-row" data-action="open-category" data-cat="${esc(c.category)}" aria-label="${esc(c.category)}, ${spoken(c.total)}. Ver no Histórico">
        <span class="top"><span class="name">${esc(c.category)}</span><span class="val">${money(c.total)}</span></span>
        <span class="cat-bar"><i style="width:${Math.max(2, Math.round((c.total / max) * 100))}%"></i></span></button>`).join('')}</section>`
    : `<section class="group"><div class="empty">${icons.receipt}<strong>Nenhum registro ainda</strong>${onlyOpening ? '<button class="btn inline" data-action="new">Registrar o primeiro gasto</button>' : '<span>Ainda não há gastos por categoria</span>'}</div></section>`;

  return `
    <header class="large-header"><h1 class="page-title">Viagem EUA</h1>
      <button class="icon-btn" data-action="open-settings" aria-label="Ajustes">${icons.gear}</button></header>
    <button class="cash-row" data-action="toggle-cash" aria-expanded="${expanded}" aria-label="${label}, ${spoken(shown)}. Toque para alternar a visão">
      <span class="secondary">${label}</span><span class="val">${money(shown)}${icons.updown}</span></button>
    ${cashList}
    <p class="secondary hero-label">Gasto líquido</p>
    <p class="hero" ${valAttr(net)}>${money(net)}</p>
    <section class="group">
      <div class="row"><span>Gasto total</span><span class="val" ${valAttr(L.totalSpent(s))}>${money(L.totalSpent(s))}</span></div>
      <div class="row"><span>Cashback recebido</span><span class="val ${cashback ? 'entrada' : ''}" ${valAttr(cashback)}>${cashback ? entry(cashback) : money(0)}</span></div>
      <div class="row"><span>Saldo dos gift cards</span><span class="val" ${valAttr(L.giftCardsTotal(s))}>${money(L.giftCardsTotal(s))}</span></div>
    </section>
    ${budget}
    <h2 class="section-title">Total por categoria</h2>
    ${catHtml}`;
}

// ---------- Linhas de registro (Histórico e detalhe do gift card) ----------
function describe(r) {
  switch (r.type) {
    case 'opening': return { icon: icons.in, kind: 'in', title: 'Saldo inicial', sub: 'Aporte', amount: entry(r.amount), cls: 'entrada', say: `entrada de ${spoken(r.amount)}` };
    case 'topup': return { icon: icons.in, kind: 'in', title: 'Aporte', sub: 'Adicionar dólar', amount: entry(r.amount), cls: 'entrada', say: `entrada de ${spoken(r.amount)}` };
    case 'expense': return { icon: icons.out, title: r.name || r.category, sub: r.name ? `Gasto · ${r.category}` : 'Gasto', amount: exit(r.amount), say: `saída de ${spoken(r.amount)}` };
    case 'giftPurchase': return { icon: icons.out, title: r.store, sub: `Compra de gift card · cashback ${percentText(r.percentBp)} · ${r.category}`, amount: exit(r.amount), say: `saída de ${spoken(r.amount)}` };
    default: {
      const conta = r.amount - r.giftPart;
      const sub = `Compra na loja · ${r.name ? `${r.store} · ` : ''}${r.category}${r.giftPart > 0 && conta > 0 ? ` · ${money(r.giftPart)} do gift card` : ''}`;
      return conta > 0
        ? { icon: icons.store, title: r.name || r.store, sub, amount: exit(conta), say: `saída de ${spoken(conta)} da conta` }
        : { icon: icons.store, title: r.name || r.store, sub, amount: money(r.giftPart), cls: 'muted', say: `${spoken(r.giftPart)} pagos com gift card, sem mexer na conta` };
    }
  }
}

function recordRow(r) {
  const d = describe(r);
  return `<div class="swipe" data-swipe="${r.id}">
    <div class="swipe-del" aria-hidden="true">Apagar</div>
    <button class="slide" data-action="edit" data-id="${r.id}" aria-label="${esc(d.title)}, ${esc(d.sub)}, ${d.say}. Toque para editar">
      <span class="ico ${d.kind || ''}">${d.icon}</span>
      <span class="mid"><span class="title">${esc(d.title)}</span><span class="sub">${esc(d.sub)}</span></span>
      <span class="amt ${d.cls || ''}">${d.amount}</span>
    </button></div>`;
}

function groupedByDay(records) {
  const today = todayISO();
  const out = [];
  let lastDay = null;
  let open = false;
  for (const r of records) {
    if (r.date !== lastDay) {
      if (open) out.push('</section>');
      out.push(`<h2 class="day-head">${esc(dayLabel(r.date, today))}</h2><section class="group tight">`);
      lastDay = r.date;
      open = true;
    }
    out.push(recordRow(r));
  }
  if (open) out.push('</section>');
  return out.join('');
}

export function historyScreen(s, ui) {
  const filter = ui.filter;
  const list = L.history(s, filter);
  const chips = [null, ...s.categories].map((c) => `<button class="chip" data-action="filter" data-cat="${esc(c ?? '')}" aria-pressed="${c === filter}">${c === null ? 'Todas' : esc(c)}</button>`).join('');
  const body = list.length
    ? groupedByDay(list)
    : `<div class="empty">${icons.receipt}<strong>${filter ? MSG.FILTRO_VAZIO : 'Nenhum registro ainda'}</strong>${filter ? '' : '<button class="btn inline" data-action="new">Registrar o primeiro gasto</button>'}</div>`;
  return `<h1 class="page-title">Histórico</h1>
    <div class="chips" role="group" aria-label="Filtrar por categoria" style="margin-top:12px">${chips}</div>${body}`;
}

// ---------- Gift cards ----------
export function giftCardsScreen(s, ui) {
  const all = L.giftCards(s);
  const list = ui.giftSeg === 'todos' ? all : all.filter((g) => g.active);
  const total = L.giftCardsTotal(s);
  let body;
  if (all.length === 0) {
    body = `<div class="empty">${icons.gift}<strong>${MSG.SEM_GIFT}</strong><span>Registre uma compra de gift card pelo +</span></div>`;
  } else if (list.length === 0) {
    body = `<div class="empty">${icons.gift}<strong>Nenhum gift card com saldo</strong><button class="link" data-action="gift-seg" data-seg="todos">Ver Todos</button></div>`;
  } else {
    body = `<section class="group">${list.map((g) => `<button class="row ${g.active ? '' : 'zerado'}" data-action="gift-detail" data-store="${esc(g.store)}" aria-label="${esc(g.store)}, ${spoken(g.balance)}${g.active ? '' : ', zerado'}">
      <span class="name">${esc(g.store)}</span><span class="val">${money(g.balance)}</span>${chev}</button>`).join('')}</section>`;
  }
  return `<h1 class="page-title">Gift cards</h1>
    <div class="summary"><span class="secondary">Saldo dos gift cards</span><span class="val" ${valAttr(total)}>${money(total)}</span></div>
    <div class="segmented" role="group" aria-label="Visão dos gift cards">
      <button data-action="gift-seg" data-seg="ativos" aria-pressed="${ui.giftSeg !== 'todos'}">Ativos</button>
      <button data-action="gift-seg" data-seg="todos" aria-pressed="${ui.giftSeg === 'todos'}">Todos</button></div>${body}`;
}

export function giftDetail(s, ui) {
  const card = L.giftCards(s).find((g) => g.store === ui.giftStore);
  if (!card) return null;
  const recs = L.giftCardRecords(s, card.store);
  return `<nav class="nav"><button class="link" data-action="back">${icons.back}<span>Gift cards</span></button></nav>
    <h1 class="page-title">${esc(card.store)}</h1>
    <div class="summary"><span class="secondary">Saldo atual</span><span class="val ${card.active ? '' : 'zerado'}" ${valAttr(card.balance)}>${money(card.balance)}</span></div>
    ${groupedByDay(recs)}`;
}

// ---------- Ajustes ----------
const nav = (title) => `<nav class="nav"><button class="link" data-action="back">${icons.back}<span>${esc(title)}</span></button></nav>`;

export function settings(s) {
  return `${nav('Início')}<h1 class="page-title">Ajustes</h1>
    <section class="group">
      <button class="row" data-action="go" data-route="budget"><span>Orçamento limite</span>${chev}</button>
      <button class="row" data-action="go" data-route="categories"><span>Categorias</span>${chev}</button></section>`;
}

export function budgetScreen(s) {
  return `${nav('Ajustes')}<h1 class="page-title">Orçamento limite</h1>
    <p class="secondary" style="margin-top:8px">Opcional, único para a viagem toda. Resta = orçamento − gasto líquido.</p>
    <div class="prefix-field"><input id="budget-amount" class="money-input" placeholder="US$ 0,00" aria-label="Orçamento limite em dólares" aria-describedby="budget-err"></div>
    <div id="budget-err" class="field-err outside-err" role="alert"></div>
    <section class="group tight" style="background:none;padding:0"><button id="budget-save" class="btn" data-action="save-budget" disabled>Salvar</button>
    ${s.budget != null ? '<button class="btn danger" data-action="remove-budget">Remover orçamento</button>' : ''}</section>`;
}

export function categoriesScreen(s, ui) {
  const totals = new Map(L.categoryTotals(s).map((c) => [c.category, c.total]));
  const rows = s.categories.map((c) => `<div class="swipe" data-swipe-cat="${esc(c)}"><div class="swipe-del" aria-hidden="true">Apagar</div>
    <div class="slide"><span class="mid"><span class="title">${esc(c)}</span></span><span class="amt">${money(totals.get(c) ?? 0)}</span>
    <button class="icon-btn" style="color:var(--cor-erro)" data-action="delete-category" data-cat="${esc(c)}" aria-label="Apagar categoria ${esc(c)}">${icons.trash}</button></div></div>`).join('');
  return `${nav('Ajustes')}
    <div class="large-header"><h1 class="page-title">Categorias</h1>
      <button class="icon-btn" data-action="toggle-new-category" aria-label="Nova categoria" aria-expanded="${ui.newCategory}">${icons.plus}</button></div>
    ${ui.newCategory ? `<div class="prefix-field" style="margin-top:8px"><input id="category-name" class="text-input" style="text-align:left" placeholder="Nome da categoria" aria-label="Nome da categoria" aria-describedby="category-err" autocomplete="off"><button class="link" data-action="add-category">Adicionar</button></div><div id="category-err" class="field-err outside-err" role="alert"></div>` : ''}
    <section class="group">${rows}</section>`;
}
