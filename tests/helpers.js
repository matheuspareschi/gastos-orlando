import assert from 'node:assert/strict';
import * as L from '../src/domain/ledger.js';

export const D = (dollars) => Math.round(dollars * 100); // só nos testes: US$ -> centavos
export const TODAY = '2026-12-05';

/** Aplica uma operação que deve dar certo e devolve o novo estado. */
export const must = (res) => {
  assert.equal(res.ok, true, `esperava sucesso, veio: ${res.error}`);
  return res.state;
};
export const refused = (res, message) => {
  assert.equal(res.ok, false, 'esperava recusa');
  assert.equal(res.error, message);
};

export const withOpening = (dollars = 1032) =>
  must(L.setOpeningBalance(L.createState(), { amount: D(dollars) }, { today: '2026-12-01' }));
export const add = (state, input) => must(L.addRecord(state, { date: TODAY, ...input }));
export const expense = (state, dollars, category = 'Comida', name = 'Almoço') => add(state, { type: 'expense', name, amount: D(dollars), category });
export const gift = (state, store, dollars, pct, category = 'Roupas') =>
  add(state, { type: 'giftPurchase', store, amount: D(dollars), percentBp: pct * 100, category });
export const shop = (state, store, total, giftPart, category = 'Roupas', name = 'Tênis') =>
  add(state, { type: 'storePurchase', name, store, amount: D(total), giftPart: D(giftPart), category });
export const lastId = (state) => state.records.at(-1).id;
export const idOf = (state, type, nth = 0) => state.records.filter((r) => r.type === type)[nth].id;
