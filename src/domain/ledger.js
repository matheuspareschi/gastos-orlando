// Domínio puro: tudo é derivado da lista de registros (nada de totais guardados).
// Registro: { id, type, date, amount, name?, category?, store?, percentBp?, giftPart? }
// name: obrigatório em 'expense' e 'storePurchase' (registros antigos sem nome continuam válidos até serem editados).
// type: 'opening' | 'topup' | 'expense' | 'giftPurchase' | 'storePurchase'
import { MSG, excedido } from './messages.js';
import { cashbackOf, formatUSD } from './money.js';

export const DEFAULT_CATEGORIES = Object.freeze(['Roupas', 'Comida', 'Viagem', 'Transporte', 'Presentes', 'Atrações']);

export const createState = () => ({
  records: [],
  categories: [...DEFAULT_CATEGORIES],
  budget: null, // centavos ou null
  nextId: 1,
});

const ok = (state, extra = {}) => ({ ok: true, state, ...extra });
const fail = (error) => ({ ok: false, error });
const key = (s) => String(s ?? '').trim().toLowerCase();
const validAmount = (n) => Number.isSafeInteger(n) && n > 0;
const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

// ---------- Efeitos de um registro ----------
export const cashbackOfRecord = (r) => (r.type === 'giftPurchase' ? cashbackOf(r.amount, r.percentBp) : 0);

/** Quanto o registro muda o saldo da conta. */
export function accountEffect(r) {
  switch (r.type) {
    case 'opening':
    case 'topup': return r.amount;
    case 'expense': return -r.amount;
    case 'giftPurchase': return -r.amount + cashbackOfRecord(r);
    case 'storePurchase': return -(r.amount - r.giftPart);
    default: return 0;
  }
}

/** Quanto entra no gasto total (bruto, antes do cashback). */
export function spentOf(r) {
  switch (r.type) {
    case 'expense':
    case 'giftPurchase': return r.amount;
    case 'storePurchase': return r.amount - r.giftPart;
    default: return 0;
  }
}

/** Quanto entra no total da categoria (ver README: decisão sobre gift card). */
export function categoryAmountOf(r) {
  if (r.type === 'expense' || r.type === 'storePurchase') return r.amount;
  return 0; // a compra do gift card só entra no gasto total; a categoria vem do uso
}

// ---------- Seletores ----------
export const balance = (s) => s.records.reduce((t, r) => t + accountEffect(r), 0);
export const totalSpent = (s) => s.records.reduce((t, r) => t + spentOf(r), 0);
export const cashbackTotal = (s) => s.records.reduce((t, r) => t + cashbackOfRecord(r), 0);
export const netSpent = (s) => totalSpent(s) - cashbackTotal(s);
export const hasOpening = (s) => s.records.some((r) => r.type === 'opening');

function giftBalancesOf(records) {
  const map = new Map();
  for (const r of records) {
    const k = key(r.store);
    if (r.type === 'giftPurchase') {
      const cur = map.get(k) ?? { store: r.store.trim(), balance: 0 };
      cur.balance += r.amount;
      map.set(k, cur);
    }
  }
  for (const r of records) {
    if (r.type === 'storePurchase' && r.giftPart > 0) {
      const cur = map.get(key(r.store));
      if (cur) cur.balance -= r.giftPart;
      else map.set(key(r.store), { store: r.store.trim(), balance: -r.giftPart });
    }
  }
  return map;
}
const giftBalanceOf = (records, store) => giftBalancesOf(records).get(key(store))?.balance ?? 0;

/** Todos os gift cards (inclui zerados), ordem alfabética. */
export function giftCards(s) {
  return [...giftBalancesOf(s.records).values()]
    .map((g) => ({ store: g.store, balance: g.balance, active: g.balance > 0 }))
    .sort((a, b) => a.store.localeCompare(b.store, 'pt-BR'));
}
export const activeGiftCards = (s) => giftCards(s).filter((g) => g.active);
export const giftCardsTotal = (s) => activeGiftCards(s).reduce((t, g) => t + g.balance, 0);
export const cashPlusGiftCards = (s) => balance(s) + giftCardsTotal(s);

/** Registros que compõem um gift card (compras e usos), do mais recente ao mais antigo. */
export function giftCardRecords(s, store) {
  return sortHistory(
    s.records.filter((r) => key(r.store) === key(store) && (r.type === 'giftPurchase' || (r.type === 'storePurchase' && r.giftPart > 0))),
  );
}

/** Totais por categoria, do maior para o menor (empate: alfabético). */
export function categoryTotals(s) {
  const totals = new Map(s.categories.map((c) => [c, 0]));
  for (const r of s.records) {
    if (r.category != null) totals.set(r.category, (totals.get(r.category) ?? 0) + categoryAmountOf(r));
  }
  return [...totals].map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category, 'pt-BR'));
}

/** null sem limite; senão { budget, remaining, exceededBy, ratio, message }. */
export function budgetStatus(s) {
  if (s.budget == null) return null;
  const net = netSpent(s);
  const remaining = s.budget - net;
  const exceededBy = Math.max(0, -remaining);
  return {
    budget: s.budget,
    remaining,
    exceededBy,
    ratio: Math.min(1, net / s.budget),
    message: exceededBy > 0 ? excedido(formatUSD(exceededBy)) : `Resta do orçamento: ${formatUSD(remaining)}`,
  };
}

function sortHistory(list) {
  return [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
}

/** Histórico do mais recente ao mais antigo; filtro opcional por categoria. */
export function history(s, category = null) {
  const list = category ? s.records.filter((r) => r.category === category) : s.records;
  return sortHistory(list);
}
export const historyEmptyMessage = (s, category) =>
  category && history(s, category).length === 0 ? MSG.FILTRO_VAZIO : null;

// ---------- Validação de campos ----------
function checkFields(r, others) {
  const t = r.type;
  if (!validDate(r.date)) return MSG.DATA;
  if (t === 'giftPurchase' || t === 'storePurchase') {
    if (!key(r.store)) return MSG.SEM_LOJA;
  }
  if ((t === 'expense' || t === 'storePurchase') && !String(r.name ?? '').trim()) return MSG.SEM_NOME_GASTO;
  if (!validAmount(r.amount)) return MSG.VALOR;
  if (t === 'giftPurchase') {
    if (!Number.isInteger(r.percentBp) || r.percentBp <= 0 || r.percentBp >= 10000) return MSG.PERCENTUAL;
  }
  if (t === 'expense' || t === 'giftPurchase' || t === 'storePurchase') {
    if (!r.category) return MSG.SEM_CATEGORIA;
  }
  if (t === 'storePurchase') {
    if (!Number.isSafeInteger(r.giftPart) || r.giftPart < 0) return MSG.VALOR;
    if (r.giftPart > r.amount) return MSG.PARTE_GIFT;
    if (r.giftPart > giftBalanceOf(others, r.store)) return MSG.SALDO_GIFT;
  }
  return null;
}

function normalize(input) {
  const r = { ...input };
  if (r.store != null) r.store = String(r.store).trim();
  if (r.name != null) r.name = String(r.name).trim().slice(0, 60);
  if (r.type !== 'expense' && r.type !== 'storePurchase') delete r.name;
  if (r.type === 'storePurchase' && r.giftPart == null) r.giftPart = 0;
  return r;
}

const EDITABLE = {
  opening: ['amount', 'date'],
  topup: ['amount', 'date'],
  expense: ['name', 'amount', 'category', 'date'],
  giftPurchase: ['amount', 'category', 'date', 'percentBp'],
  storePurchase: ['name', 'amount', 'giftPart', 'category', 'date'],
};

// ---------- Mutações (retornam novo estado; nunca alteram o antigo) ----------
function put(state, rec, previous, ctx) {
  const others = previous ? state.records.filter((r) => r.id !== previous.id) : state.records;
  const fieldError = checkFields(rec, others);
  if (fieldError) return fail(fieldError);

  const next = [...others, rec];
  if (rec.type === 'giftPurchase' && giftBalanceOf(next, rec.store) < 0) return fail(MSG.GIFT_MENOR_USADO);

  const before = balance(state);
  const after = next.reduce((t, r) => t + accountEffect(r), 0);
  if (after < 0 && after < before) return fail(MSG.SALDO_CONTA);

  return ok({ ...state, records: next, nextId: previous ? state.nextId : state.nextId + 1 }, { record: rec });
}

/** Saldo inicial: primeiro registro (aporte). Só uma vez. */
export function setOpeningBalance(state, { amount, date }, ctx = {}) {
  if (hasOpening(state)) return fail(MSG.SALDO_INICIAL_JA_INFORMADO);
  const rec = { id: state.nextId, type: 'opening', date: date ?? ctx.today, amount };
  return put(state, rec, null, ctx);
}

/** Novo registro: topup | expense | giftPurchase | storePurchase. */
export function addRecord(state, input, ctx = {}) {
  if (!hasOpening(state)) return fail(MSG.SEM_SALDO_INICIAL);
  if (!['topup', 'expense', 'giftPurchase', 'storePurchase'].includes(input.type)) return fail('Tipo de registro inválido');
  const rec = normalize({ ...input, id: state.nextId, date: input.date ?? ctx.today });
  return put(state, rec, null, ctx);
}

/** Edita valor/categoria/data (e percentual / parte do gift card, conforme o tipo). */
export function updateRecord(state, id, changes) {
  const prev = state.records.find((r) => r.id === id);
  if (!prev) return fail('Registro não encontrado');
  const patch = {};
  for (const f of EDITABLE[prev.type]) if (f in changes) patch[f] = changes[f];
  return put(state, normalize({ ...prev, ...patch }), prev);
}

export function deleteRecord(state, id) {
  const rec = state.records.find((r) => r.id === id);
  if (!rec) return fail('Registro não encontrado');
  if (rec.type === 'opening') return fail(MSG.APAGAR_SALDO_INICIAL);
  const next = state.records.filter((r) => r.id !== id);
  if (rec.type === 'giftPurchase' && giftBalanceOf(next, rec.store) < 0) return fail(MSG.APAGAR_GIFT_USADO);
  // Apagar um aporte pode deixar o saldo negativo (decisão do dono do app).
  return ok({ ...state, records: next }, { record: rec });
}

// ---------- Categorias e orçamento ----------
export function addCategory(state, name) {
  const n = String(name ?? '').trim();
  if (!n) return fail(MSG.SEM_NOME);
  if (state.categories.some((c) => key(c) === key(n))) return fail(MSG.CATEGORIA_REPETIDA);
  return ok({ ...state, categories: [...state.categories, n] });
}

export function deleteCategory(state, name) {
  if (state.records.some((r) => r.category === name)) return fail(MSG.CATEGORIA_EM_USO);
  return ok({ ...state, categories: state.categories.filter((c) => c !== name) });
}

export function setBudget(state, amount) {
  if (!validAmount(amount)) return fail(MSG.VALOR);
  return ok({ ...state, budget: amount });
}
export const removeBudget = (state) => ok({ ...state, budget: null });
