// Persistência local (localStorage) + estado da aplicação + "Desfazer" de um nível.
// O armazenamento é injetado (window.localStorage no app, um objeto simples nos testes).
import { createState } from '../domain/ledger.js';

export const STORAGE_KEY = 'gastos-orlando:v1';
export const CORRUPT_KEY = 'gastos-orlando:corrompido';
export const SAVE_ERROR = 'Não foi possível salvar no aparelho';

const isInt = (n) => Number.isSafeInteger(n);
const TYPES = ['opening', 'topup', 'expense', 'giftPurchase', 'storePurchase'];

function validRecord(r) {
  if (!r || !TYPES.includes(r.type) || !isInt(r.id) || !isInt(r.amount) || r.amount <= 0) return false;
  if (typeof r.date !== 'string') return false;
  if (r.name != null && typeof r.name !== 'string') return false;
  if (r.type === 'giftPurchase' && !isInt(r.percentBp)) return false;
  if (r.type === 'storePurchase' && !(isInt(r.giftPart) && r.giftPart >= 0 && r.giftPart <= r.amount)) return false;
  if ((r.type === 'giftPurchase' || r.type === 'storePurchase') && typeof r.store !== 'string') return false;
  return true;
}

export function validState(s) {
  return !!s && Array.isArray(s.records) && s.records.every(validRecord)
    && Array.isArray(s.categories) && s.categories.every((c) => typeof c === 'string')
    && (s.budget === null || (isInt(s.budget) && s.budget > 0))
    && isInt(s.nextId) && s.records.every((r) => r.id < s.nextId);
}

/** Lê o estado salvo. Dado ilegível nunca é apagado: vai para CORRUPT_KEY. */
export function loadState(storage) {
  let raw;
  try { raw = storage.getItem(STORAGE_KEY); } catch { return { state: createState(), status: 'unavailable' }; }
  if (raw == null) return { state: createState(), status: 'empty' };
  try {
    const data = JSON.parse(raw);
    if (data?.version === 1 && validState(data.state)) return { state: data.state, status: 'loaded' };
  } catch { /* cai no bloco de recuperação */ }
  try { storage.setItem(CORRUPT_KEY, raw); } catch { /* sem espaço: segue */ }
  return { state: createState(), status: 'corrupt' };
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state }));
}

/**
 * Store da aplicação.
 *  run(op)  op: (state) => {ok, state, error?}. Se ok, salva e guarda o estado anterior para "Desfazer".
 *  undo()   volta ao estado anterior (só a última ação) e salva.
 *  clearUndo()  chamado quando o aviso "Desfazer" some (~4 s); a alteração segue valendo.
 */
export function createStore(storage) {
  const loaded = loadState(storage);
  let state = loaded.state;
  let previous = null;
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn(state));

  function commit(next) {
    try { saveState(storage, next); } catch { return false; }
    state = next;
    return true;
  }

  return {
    loadStatus: loaded.status,
    getState: () => state,
    canUndo: () => previous !== null,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    run(op) {
      const res = op(state);
      if (!res.ok) return res; // recusa: nada muda e não há "Desfazer"
      const before = state;
      if (!commit(res.state)) return { ok: false, error: SAVE_ERROR };
      previous = before;
      notify();
      return res;
    },
    undo() {
      if (previous === null) return false;
      const target = previous;
      if (!commit(target)) return false;
      previous = null;
      notify();
      return true;
    },
    clearUndo() { previous = null; },
  };
}
