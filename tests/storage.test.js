import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/domain/ledger.js';
import { createStore, loadState, STORAGE_KEY, CORRUPT_KEY, SAVE_ERROR } from '../src/storage/store.js';
import { D, TODAY } from './helpers.js';

const memory = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), _m: m };
};
const start = (storage = memory()) => {
  const st = createStore(storage);
  st.run((s) => L.setOpeningBalance(s, { amount: D(985.5), date: TODAY }));
  return st;
};
const gasto = (v, categoria = 'Comida') => (s) => L.addRecord(s, { type: 'expense', name: 'Almoço', amount: D(v), category: categoria, date: TODAY });

describe('Persistência local', () => {
  it('Os dados sobrevivem a recarregar o app', () => {
    const storage = memory();
    const a = start(storage);
    a.run(gasto(18));
    const b = createStore(storage); // "reabrir"
    assert.equal(b.loadStatus, 'loaded');
    assert.equal(L.balance(b.getState()), D(967.5));
    assert.equal(b.getState().records.length, 2);
  });
  it('Primeiro acesso começa vazio', () => {
    const st = createStore(memory());
    assert.equal(st.loadStatus, 'empty');
    assert.equal(L.hasOpening(st.getState()), false);
  });
  it('Dado corrompido não é apagado e o app começa limpo', () => {
    const storage = memory({ [STORAGE_KEY]: '{quebrado' });
    const r = loadState(storage);
    assert.equal(r.status, 'corrupt');
    assert.equal(storage.getItem(CORRUPT_KEY), '{quebrado');
    assert.equal(r.state.records.length, 0);
  });
  it('Estrutura inválida também é tratada como corrompida', () => {
    const bad = JSON.stringify({ version: 1, state: { records: [{ type: 'expense', id: 1, amount: 1.5, date: 'x' }], categories: [], budget: null, nextId: 2 } });
    assert.equal(loadState(memory({ [STORAGE_KEY]: bad })).status, 'corrupt');
  });
  it('Guarda só centavos inteiros, sem totais derivados', () => {
    const storage = memory();
    start(storage).run(gasto(18));
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    assert.deepEqual(Object.keys(saved.state).sort(), ['budget', 'categories', 'nextId', 'records']);
    assert.ok(saved.state.records.every((r) => Number.isInteger(r.amount)));
  });
  it('Falha ao gravar não altera o estado', () => {
    const storage = memory();
    const st = start(storage);
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    const res = st.run(gasto(18));
    assert.deepEqual([res.ok, res.error], [false, SAVE_ERROR]);
    assert.equal(L.balance(st.getState()), D(985.5));
    assert.equal(st.canUndo(), true); // o "Desfazer" da ação anterior continua valendo
  });
});

describe('Desfazer', () => {
  it('Desfazer um registro que acabou de salvar', () => {
    const storage = memory();
    const st = start(storage);
    st.run(gasto(18));
    assert.equal(L.balance(st.getState()), D(967.5));
    assert.equal(st.undo(), true);
    assert.equal(L.balance(st.getState()), D(985.5));
    assert.equal(L.balance(createStore(storage).getState()), D(985.5)); // persistido
  });
  it('Desfazer uma edição', () => {
    const st = start();
    st.run(gasto(81));
    const id = st.getState().records.at(-1).id;
    st.run((s) => L.updateRecord(s, id, { amount: D(18) }));
    assert.equal(L.balance(st.getState()), D(967.5));
    st.undo();
    assert.equal(L.balance(st.getState()), D(904.5));
  });
  it('Desfazer uma exclusão', () => {
    const st = start();
    st.run(gasto(18));
    const id = st.getState().records.at(-1).id;
    st.run((s) => L.deleteRecord(s, id));
    assert.equal(L.balance(st.getState()), D(985.5));
    st.undo();
    assert.equal(L.balance(st.getState()), D(967.5));
    assert.deepEqual(st.getState().records.at(-1), { id, type: 'expense', name: 'Almoço', amount: D(18), category: 'Comida', date: TODAY });
  });
  it('Só a última ação pode ser desfeita', () => {
    const st = start();
    st.run(gasto(18));
    st.run(gasto(10));
    st.undo();
    assert.equal(L.balance(st.getState()), D(967.5)); // o gasto de 18 continua
    assert.equal(st.undo(), false);
  });
  it('Depois que o aviso some, a alteração continua valendo', () => {
    const st = start();
    st.run(gasto(18));
    st.clearUndo();
    assert.equal(st.canUndo(), false);
    assert.equal(st.undo(), false);
    assert.equal(L.balance(st.getState()), D(967.5));
  });
  it('Ação recusada não cria aviso de Desfazer nem muda nada', () => {
    const st = start();
    st.clearUndo();
    const res = st.run((s) => L.deleteRecord(s, s.records[0].id));
    assert.equal(res.ok, false);
    assert.equal(st.canUndo(), false);
  });
  it('Notifica quem escuta a cada mudança', () => {
    const st = start();
    let n = 0;
    st.subscribe(() => n++);
    st.run(gasto(1));
    st.undo();
    assert.equal(n, 2);
  });
});
