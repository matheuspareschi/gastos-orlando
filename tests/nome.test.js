// Nome do gasto (pedido depois do BDD): obrigatório em Gasto e em Compra na loja.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/domain/ledger.js';
import { MSG } from '../src/domain/messages.js';
import { loadState, STORAGE_KEY } from '../src/storage/store.js';
import { D, must, refused, withOpening, add, expense, gift, shop, idOf, TODAY } from './helpers.js';

const SEM_NOME = 'Informe o nome do gasto';

describe('Nome do gasto', () => {
  it('Usa o texto de erro novo', () => assert.equal(MSG.SEM_NOME_GASTO, SEM_NOME));

  it('Recusar gasto sem nome', () => {
    const s = withOpening();
    refused(L.addRecord(s, { type: 'expense', amount: D(18), category: 'Comida', date: TODAY }), SEM_NOME);
    assert.equal(s.records.length, 1);
  });
  it('Recusar nome só com espaços', () => {
    refused(L.addRecord(withOpening(), { type: 'expense', name: '   ', amount: D(18), category: 'Comida', date: TODAY }), SEM_NOME);
  });
  it('Recusar compra na loja sem nome', () => {
    const s = gift(withOpening(), 'Adidas', 100, 10);
    refused(L.addRecord(s, { type: 'storePurchase', store: 'Adidas', amount: D(60), giftPart: D(60), category: 'Roupas', date: TODAY }), SEM_NOME);
  });
  it('O nome é guardado sem espaços nas pontas e limitado a 60 caracteres', () => {
    let s = add(withOpening(), { type: 'expense', name: `  ${'A'.repeat(80)}  `, amount: D(5), category: 'Comida' });
    assert.equal(s.records.at(-1).name, 'A'.repeat(60));
    s = add(s, { type: 'expense', name: '  Café  ', amount: D(5), category: 'Comida' });
    assert.equal(s.records.at(-1).name, 'Café');
  });
  it('Dois gastos de mesmo valor e categoria se distinguem pelo nome', () => {
    let s = expense(withOpening(), 18, 'Comida', 'Almoço');
    s = expense(s, 18, 'Comida', 'Jantar');
    assert.deepEqual(L.history(s, 'Comida').map((r) => r.name), ['Jantar', 'Almoço']);
  });
  it('Compra de gift card e aporte não pedem nome (e ignoram um nome enviado)', () => {
    let s = gift(withOpening(), 'Gap', 50, 7);
    s = add(s, { type: 'topup', amount: D(10), name: 'x' });
    assert.ok(s.records.every((r) => r.type === 'expense' || r.type === 'storePurchase' || r.name === undefined));
  });
  it('Editar o nome de um gasto', () => {
    let s = expense(withOpening(), 18);
    const saldo = L.balance(s);
    s = must(L.updateRecord(s, idOf(s, 'expense'), { name: 'Jantar' }));
    assert.equal(s.records.at(-1).name, 'Jantar');
    assert.equal(L.balance(s), saldo);
  });
  it('Não deixar o nome em branco ao editar', () => {
    const s = expense(withOpening(), 18);
    refused(L.updateRecord(s, idOf(s, 'expense'), { name: '' }), SEM_NOME);
    assert.equal(s.records.at(-1).name, 'Almoço');
  });
  it('Editar o nome da compra na loja', () => {
    let s = shop(gift(withOpening(), 'Adidas', 100, 10), 'Adidas', 60, 60);
    s = must(L.updateRecord(s, idOf(s, 'storePurchase'), { name: 'Camiseta' }));
    assert.equal(s.records.find((r) => r.type === 'storePurchase').name, 'Camiseta');
  });
});

describe('Dados antigos (sem nome)', () => {
  const legado = {
    version: 1,
    state: {
      records: [
        { id: 1, type: 'opening', date: '2026-12-01', amount: D(1000) },
        { id: 2, type: 'expense', date: TODAY, amount: D(18), category: 'Comida' },
      ],
      categories: [...L.DEFAULT_CATEGORIES], budget: null, nextId: 3,
    },
  };
  const storage = { getItem: (k) => (k === STORAGE_KEY ? JSON.stringify(legado) : null), setItem() {} };

  it('Registros salvos antes do campo Nome continuam carregando', () => {
    const r = loadState(storage);
    assert.equal(r.status, 'loaded');
    assert.equal(L.balance(r.state), D(982));
  });
  it('Registro antigo pode ser apagado, mas editar exige informar o nome', () => {
    const { state } = loadState(storage);
    refused(L.updateRecord(state, 2, { date: '2026-12-02' }), SEM_NOME);
    const ok = must(L.updateRecord(state, 2, { name: 'Almoço' }));
    assert.equal(ok.records.at(-1).name, 'Almoço');
    must(L.deleteRecord(state, 2));
  });
});
