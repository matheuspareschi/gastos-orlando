// Cenários do BDD (seção 2) com os valores exatos dos exemplos.
// Cenários marcados [AJUSTADO] seguem as decisões tomadas depois do BDD (ver README).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/domain/ledger.js';
import { MSG } from '../src/domain/messages.js';
import { cashbackOf, formatUSD, parseMoney, parsePercent } from '../src/domain/money.js';
import { D, must, refused, withOpening, add, expense, gift, shop, idOf, TODAY } from './helpers.js';

const bal = (s) => L.balance(s);
const cardOf = (s, store) => L.giftCards(s).find((g) => g.store === store);
const catTotal = (s, c) => L.categoryTotals(s).find((x) => x.category === c).total;

describe('2.1 Saldo da conta', () => {
  it('Informar o saldo inicial', () => {
    const s = withOpening(1032);
    assert.equal(bal(s), D(1032));
    assert.equal(L.totalSpent(s), 0);
    const h = L.history(s);
    assert.equal(h.length, 1);
    assert.equal(h[0].type, 'opening');
    assert.equal(h[0].amount, D(1032));
  });
  it('Editar o saldo inicial', () => {
    let s = withOpening(1032);
    s = expense(s, 46.5); // saldo 985,50
    assert.equal(bal(s), D(985.5));
    s = must(L.updateRecord(s, idOf(s, 'opening'), { amount: D(1100) }));
    assert.equal(bal(s), D(1053.5));
  });
  it('Não apagar o saldo inicial', () => {
    const s = withOpening();
    refused(L.deleteRecord(s, idOf(s, 'opening')), 'O saldo inicial não pode ser apagado');
    assert.equal(bal(s), D(1032));
  });
  it('Adicionar dólar à conta', () => {
    let s = withOpening(967.5);
    s = add(s, { type: 'topup', amount: D(200) });
    assert.equal(bal(s), D(1167.5));
    assert.equal(L.totalSpent(s), 0);
    assert.equal(L.history(s)[0].type, 'topup');
    assert.equal(L.history(s)[0].amount, D(200));
  });
  it('Registrar algo antes de informar o saldo inicial (suposição)', () => {
    const s = L.createState();
    refused(L.addRecord(s, { type: 'expense', name: 'Almoço', amount: D(18), category: 'Comida', date: TODAY }), 'Informe o saldo inicial antes de registrar');
    assert.equal(s.records.length, 0);
  });
  for (const [acao, valor] of [['informar o saldo inicial', 0], ['adicionar dólar', -2000], ['adicionar dólar', null]]) {
    it(`Recusar valor inválido: ${acao} com ${valor}`, () => {
      if (acao === 'informar o saldo inicial') {
        refused(L.setOpeningBalance(L.createState(), { amount: valor }, { today: TODAY }), 'Informe um valor maior que zero');
      } else {
        const s = withOpening(100);
        refused(L.addRecord(s, { type: 'topup', amount: valor, date: TODAY }), 'Informe um valor maior que zero');
        assert.equal(bal(s), D(100));
      }
    });
  }
});

describe('2.2 Compra de gift card com cashback', () => {
  it('Comprar gift card da Gap com 7% de cashback', () => {
    const s = gift(withOpening(1032), 'Gap', 50, 7, 'Roupas');
    assert.equal(bal(s), D(985.5));
    assert.equal(cardOf(s, 'Gap').balance, D(50));
    assert.equal(L.totalSpent(s), D(50));
    assert.equal(L.cashbackTotal(s), D(3.5));
    assert.equal(L.netSpent(s), D(46.5));
  });
  for (const [loja, valor, pct, cb, final] of [
    ['Gap', 50, 7, 3.5, 985.5], ['Adidas', 100, 10, 10, 942], ['Gap', 33.33, 7, 2.33, 1001],
  ]) {
    it(`Calcular o cashback: ${loja} ${valor} a ${pct}%`, () => {
      const s = gift(withOpening(1032), loja, valor, pct);
      assert.equal(L.cashbackTotal(s), D(cb));
      assert.equal(bal(s), D(final));
    });
  }
  it('Comprar gift card sem cashback [AJUSTADO: 0% agora é recusado]', () => {
    const s = withOpening(1032);
    refused(L.addRecord(s, { type: 'giftPurchase', store: 'Nike', amount: D(80), percentBp: 0, category: 'Roupas', date: TODAY }), MSG.PERCENTUAL);
    assert.equal(bal(s), D(1032));
  });
  it('Comprar dois gift cards da mesma loja (saldos somam)', () => {
    let s = gift(withOpening(1032), 'Gap', 50, 7);
    s = gift(s, 'Gap', 30, 7);
    assert.equal(cardOf(s, 'Gap').balance, D(80));
    assert.equal(L.giftCards(s).length, 1);
  });
  it('Recusar compra maior que o saldo da conta', () => {
    const s = withOpening(40);
    refused(L.addRecord(s, { type: 'giftPurchase', store: 'Gap', amount: D(50), percentBp: 700, category: 'Roupas', date: TODAY }), 'Saldo insuficiente na conta');
    assert.equal(bal(s), D(40));
  });
  it('Recusar compra sem loja', () => {
    refused(L.addRecord(withOpening(), { type: 'giftPurchase', store: '', amount: D(50), percentBp: 700, category: 'Roupas', date: TODAY }), 'Informe a loja');
  });
  it('Recusar compra sem categoria', () => {
    refused(L.addRecord(withOpening(), { type: 'giftPurchase', store: 'Gap', amount: D(50), percentBp: 700, date: TODAY }), 'Escolha uma categoria');
  });
  for (const pct of [-500, 12000, null]) {
    it(`Recusar percentual inválido: ${pct}`, () => {
      const s = withOpening();
      refused(L.addRecord(s, { type: 'giftPurchase', store: 'Gap', amount: D(50), percentBp: pct, category: 'Roupas', date: TODAY }), 'Informe um percentual entre 0% e 100%');
      assert.equal(s.records.length, 1);
    });
  }
  it('Percentual 0% e 100% também são recusados [AJUSTADO]', () => {
    for (const bp of [0, 10000]) {
      refused(L.addRecord(withOpening(), { type: 'giftPurchase', store: 'Gap', amount: D(50), percentBp: bp, category: 'Roupas', date: TODAY }), MSG.PERCENTUAL);
    }
  });
  for (const v of [0, -1000, null]) {
    it(`Recusar valor inválido na compra: ${v}`, () => {
      const s = withOpening();
      refused(L.addRecord(s, { type: 'giftPurchase', store: 'Gap', amount: v, percentBp: 700, category: 'Roupas', date: TODAY }), 'Informe um valor maior que zero');
      assert.equal(s.records.length, 1);
    });
  }
});

describe('2.3 Compra na loja', () => {
  const base = () => gift(withOpening(1032), 'Adidas', 100, 10, 'Roupas'); // conta 942, gasto total 100, cashback 10
  // Números exatos do BDD: gift card 100, conta 900, gasto total 100 (cashback de 1 centavo compensado no saldo inicial).
  const prep = () => gift(withOpening(999.99), 'Adidas', 100, 0.01, 'Roupas');
  it('Pagar uma compra de US$ 120,00 com gift card e saldo da conta', () => {
    const s0 = base();
    const conta = bal(s0), gasto = L.totalSpent(s0), liquido = L.netSpent(s0), roupas = catTotal(s0, 'Roupas');
    const s = shop(s0, 'Adidas', 120, 100);
    assert.equal(cardOf(s, 'Adidas').balance, 0);
    assert.equal(bal(s), conta - D(20));
    assert.equal(L.totalSpent(s), gasto + D(20));
    assert.equal(L.netSpent(s), liquido + D(20));
    assert.equal(catTotal(s, 'Roupas'), roupas + D(120)); // [AJUSTADO] categoria soma a compra inteira
  });
  it('Valores exatos do BDD: conta 900 -> 880, gasto total 100 -> 120', () => {
    const s0 = prep();
    assert.equal(bal(s0), D(900));
    assert.equal(L.totalSpent(s0), D(100));
    const s = shop(s0, 'Adidas', 120, 100);
    assert.equal(cardOf(s, 'Adidas').balance, 0);
    assert.equal(bal(s), D(880));
    assert.equal(L.totalSpent(s), D(120));
  });
  it('Pagar tudo com o gift card', () => {
    const s0 = base();
    const s = shop(s0, 'Adidas', 60, 60);
    assert.equal(cardOf(s, 'Adidas').balance, D(40));
    assert.equal(bal(s), bal(s0));
    assert.equal(L.totalSpent(s), L.totalSpent(s0));
    assert.equal(L.netSpent(s), L.netSpent(s0));
    assert.equal(L.history(s, 'Roupas')[0].type, 'storePurchase'); // aparece no Histórico com a categoria
  });
  it('Pagar tudo com a conta, sem selecionar o gift card da loja', () => {
    const s0 = base();
    const s = shop(s0, 'Adidas', 30, 0);
    assert.equal(cardOf(s, 'Adidas').balance, D(100));
    assert.equal(bal(s), bal(s0) - D(30));
    assert.equal(L.totalSpent(s), L.totalSpent(s0) + D(30));
  });
  it('Gift card zerado não aparece na escolha de loja', () => {
    let s = gift(withOpening(), 'Gap', 40, 5);
    s = gift(s, 'Adidas', 100, 5);
    s = shop(s, 'Gap', 40, 40);
    const ativos = L.activeGiftCards(s).map((g) => g.store);
    assert.deepEqual(ativos, ['Adidas']);
  });
  it('Recusar parte do gift card maior que o saldo dele', () => {
    let s = gift(withOpening(), 'Adidas', 40, 5);
    const n = s.records.length;
    refused(L.addRecord(s, { type: 'storePurchase', name: 'Tênis', store: 'Adidas', amount: D(120), giftPart: D(100), category: 'Roupas', date: TODAY }), 'Saldo do gift card insuficiente');
    assert.equal(s.records.length, n);
  });
  it('Recusar quando o resto não cabe no saldo da conta', () => {
    let s = withOpening(115);
    s = gift(s, 'Adidas', 100, 5); // conta 20 (115-100+5)
    s = must(L.updateRecord(s, idOf(s, 'opening'), { amount: D(110) })); // conta 15
    assert.equal(bal(s), D(15));
    refused(L.addRecord(s, { type: 'storePurchase', name: 'Tênis', store: 'Adidas', amount: D(120), giftPart: D(100), category: 'Roupas', date: TODAY }), 'Saldo insuficiente na conta');
    assert.equal(cardOf(s, 'Adidas').balance, D(100));
  });
  it('Recusar parte do gift card maior que o total da compra', () => {
    const s = gift(withOpening(), 'Adidas', 100, 5);
    refused(L.addRecord(s, { type: 'storePurchase', name: 'Tênis', store: 'Adidas', amount: D(60), giftPart: D(80), category: 'Roupas', date: TODAY }), 'A parte do gift card não pode passar do valor da compra');
  });
  it('Recusar compra sem loja', () => {
    refused(L.addRecord(withOpening(), { type: 'storePurchase', name: 'Tênis', store: '', amount: D(60), giftPart: 0, category: 'Roupas', date: TODAY }), 'Informe a loja');
  });
  it('Recusar compra sem categoria, mesmo pagando tudo com gift card', () => {
    const s = gift(withOpening(), 'Adidas', 100, 5);
    refused(L.addRecord(s, { type: 'storePurchase', name: 'Tênis', store: 'Adidas', amount: D(60), giftPart: D(60), date: TODAY }), 'Escolha uma categoria');
  });
  for (const v of [0, -6000, null]) {
    it(`Recusar valor total inválido: ${v}`, () => {
      refused(L.addRecord(withOpening(), { type: 'storePurchase', name: 'Tênis', store: 'Adidas', amount: v, giftPart: 0, category: 'Roupas', date: TODAY }), 'Informe um valor maior que zero');
    });
  }
});

describe('2.4 Gasto direto', () => {
  it('Registrar um almoço pago direto da conta', () => {
    const s0 = expense(withOpening(1032), 46.5); // conta 985,50
    const s = expense(s0, 18, 'Comida');
    assert.equal(bal(s), D(967.5));
    assert.equal(L.totalSpent(s), D(64.5));
    assert.equal(L.netSpent(s), D(64.5));
    assert.equal(catTotal(s, 'Comida'), D(18 + 46.5));
  });
  for (const [cat, v, final] of [['Comida', 18, 982], ['Transporte', 25.5, 974.5], ['Atrações', 120, 880]]) {
    it(`Registrar gastos em categorias diferentes: ${cat}`, () => {
      const s = expense(withOpening(1000), v, cat);
      assert.equal(bal(s), D(final));
      assert.equal(catTotal(s, cat), D(v));
    });
  }
  it('Recusar gasto maior que o saldo da conta', () => {
    const s = withOpening(15);
    refused(L.addRecord(s, { type: 'expense', name: 'Almoço', amount: D(18), category: 'Comida', date: TODAY }), 'Saldo insuficiente na conta');
    assert.equal(bal(s), D(15));
  });
  it('Recusar gasto sem categoria', () => {
    refused(L.addRecord(withOpening(), { type: 'expense', name: 'Almoço', amount: D(18), date: TODAY }), 'Escolha uma categoria');
  });
  for (const v of [0, -1800, null]) {
    it(`Recusar valor inválido no gasto: ${v}`, () => {
      refused(L.addRecord(withOpening(), { type: 'expense', name: 'Almoço', amount: v, category: 'Comida', date: TODAY }), 'Informe um valor maior que zero');
    });
  }
});

describe('2.5 Categorias', () => {
  it('Ver as categorias padrão', () => {
    assert.deepEqual(L.createState().categories, ['Roupas', 'Comida', 'Viagem', 'Transporte', 'Presentes', 'Atrações']);
  });
  it('Criar uma categoria nova e usá-la', () => {
    let s = must(L.addCategory(withOpening(), 'Souvenirs'));
    assert.ok(s.categories.includes('Souvenirs'));
    s = expense(s, 10, 'Souvenirs');
    assert.equal(catTotal(s, 'Souvenirs'), D(10));
  });
  it('Recusar categoria com nome repetido (sem diferenciar maiúsculas)', () => {
    refused(L.addCategory(L.createState(), 'comida'), 'Essa categoria já existe');
  });
  it('Recusar categoria sem nome', () => {
    refused(L.addCategory(L.createState(), '   '), 'Informe um nome');
  });
  it('Não apagar categoria que já tem registros', () => {
    const s = expense(withOpening(), 18, 'Comida');
    refused(L.deleteCategory(s, 'Comida'), 'Essa categoria tem registros e não pode ser apagada');
  });
  it('Apagar categoria sem registros', () => {
    const s = must(L.deleteCategory(L.createState(), 'Viagem'));
    assert.ok(!s.categories.includes('Viagem'));
  });
});

describe('2.6 Tela Início e visões de saldo', () => {
  const preparado = () => {
    let s = withOpening(1032);
    s = gift(s, 'Gap', 50, 7, 'Roupas');
    s = gift(s, 'Adidas', 100, 10, 'Presentes');
    return expense(s, 18, 'Comida');
  };
  it('Ver o saldo em caixa ao abrir o app', () => {
    const s = withOpening(1032);
    assert.equal(formatUSD(bal(s)), 'US$ 1.032,00');
  });
  it('Ver o saldo somado aos gift cards (Em caixa 1.032,00 -> Em caixa + gift cards 1.182,00; Adidas 100, Gap 50)', () => {
    // monta um estado em que a conta fica exatamente em 1032 com 150 em gift cards
    let s = withOpening(1032 + 150 - 13.5);
    s = gift(s, 'Adidas', 100, 10);
    s = gift(s, 'Gap', 50, 7);
    assert.equal(bal(s), D(1032));
    assert.equal(formatUSD(L.cashPlusGiftCards(s)), 'US$ 1.182,00');
    assert.deepEqual(L.activeGiftCards(s).map((g) => [g.store, g.balance]), [['Adidas', D(100)], ['Gap', D(50)]]);
  });
  it('Ver o saldo sem nenhum gift card ativo', () => {
    const s = withOpening(1032);
    assert.equal(formatUSD(L.cashPlusGiftCards(s)), 'US$ 1.032,00');
    assert.equal(L.activeGiftCards(s).length, 0);
    assert.equal(MSG.SEM_GIFT, 'Nenhum gift card');
  });
  it('Ver os indicadores da viagem', () => {
    const s = preparado();
    assert.equal(formatUSD(L.netSpent(s)), 'US$ 154,50');
    assert.equal(formatUSD(L.totalSpent(s)), 'US$ 168,00');
    assert.equal(formatUSD(L.cashbackTotal(s)), 'US$ 13,50');
    assert.equal(formatUSD(L.giftCardsTotal(s)), 'US$ 150,00');
  });
  it('Total por categoria [AJUSTADO: a compra do gift card não entra na categoria]', () => {
    const s = preparado();
    assert.equal(catTotal(s, 'Comida'), D(18));
    assert.equal(catTotal(s, 'Roupas'), 0);
    assert.equal(catTotal(s, 'Presentes'), 0);
    assert.equal(L.categoryTotals(s)[0].category, 'Comida'); // maior para o menor
  });
  it('Abrir o app sem nenhum registro', () => {
    assert.equal(L.hasOpening(L.createState()), false);
  });
});

describe('2.7 Aba Gift cards', () => {
  const tres = () => {
    let s = withOpening(2000);
    s = gift(s, 'Adidas', 100, 10);
    s = gift(s, 'Gap', 50, 7);
    s = gift(s, 'Nike', 30, 5);
    return shop(s, 'Nike', 30, 30);
  };
  it('Ver só os gift cards ativos', () => {
    const a = L.activeGiftCards(tres());
    assert.deepEqual(a.map((g) => [g.store, g.balance]), [['Adidas', D(100)], ['Gap', D(50)]]);
  });
  it('Ver todos os gift cards, inclusive os zerados', () => {
    const t = L.giftCards(tres());
    assert.deepEqual(t.map((g) => [g.store, g.balance, g.active]), [['Adidas', D(100), true], ['Gap', D(50), true], ['Nike', 0, false]]);
  });
  it('Gift card que chega a zero passa para a visão Todos', () => {
    let s = gift(withOpening(), 'Adidas', 40, 5);
    s = shop(s, 'Adidas', 40, 40);
    assert.ok(!L.activeGiftCards(s).some((g) => g.store === 'Adidas'));
    const adidas = cardOf(s, 'Adidas');
    assert.equal(adidas.balance, 0);
    assert.equal(adidas.active, false);
  });
  it('Comprar de novo numa loja com gift card zerado', () => {
    let s = tres();
    s = gift(s, 'Nike', 30, 5);
    assert.deepEqual(cardOf(s, 'Nike'), { store: 'Nike', balance: D(30), active: true });
  });
});

describe('2.8 Orçamento limite', () => {
  it('Definir o orçamento em Ajustes e ver quanto resta', () => {
    let s = expense(withOpening(), 64.5);
    s = must(L.setBudget(s, D(800)));
    assert.equal(L.budgetStatus(s).message, 'Resta do orçamento: US$ 735,50');
  });
  it('O cashback devolve espaço no orçamento', () => {
    let s = must(L.setBudget(withOpening(), D(800)));
    s = gift(s, 'Gap', 50, 7);
    assert.equal(L.budgetStatus(s).message, 'Resta do orçamento: US$ 753,50');
  });
  it('Sem orçamento definido o Início não mostra nada', () => {
    assert.equal(L.budgetStatus(withOpening()), null);
  });
  it('Alterar o orçamento em Ajustes', () => {
    let s = expense(withOpening(), 154.5);
    s = must(L.setBudget(s, D(800)));
    s = must(L.setBudget(s, D(1000)));
    assert.equal(L.budgetStatus(s).message, 'Resta do orçamento: US$ 845,50');
  });
  it('Remover o orçamento em Ajustes', () => {
    let s = must(L.setBudget(withOpening(), D(800)));
    s = must(L.removeBudget(s));
    assert.equal(L.budgetStatus(s), null);
  });
  it('Estourar o orçamento', () => {
    let s = expense(withOpening(), 780);
    s = must(L.setBudget(s, D(800)));
    s = expense(s, 50, 'Comida'); // registro continua permitido (saldo 1032 - 830 = 202)
    const st = L.budgetStatus(s);
    assert.equal(st.message, 'Orçamento excedido em US$ 30,00');
    assert.equal(st.ratio, 1);
  });
  for (const v of [0, -10000, null]) {
    it(`Recusar orçamento inválido: ${v}`, () => {
      refused(L.setBudget(withOpening(), v), 'Informe um valor maior que zero');
    });
  }
});

describe('2.9 Histórico e filtro por categoria', () => {
  const montado = () => {
    let s = withOpening(1032);
    s = expense(s, 18, 'Comida');
    return gift(s, 'Gap', 50, 7, 'Roupas');
  };
  it('Ver todos os registros (mais recente primeiro; saldo inicial por último)', () => {
    const h = L.history(montado());
    assert.deepEqual(h.map((r) => r.type), ['giftPurchase', 'expense', 'opening']);
  });
  it('Filtrar o Histórico por categoria', () => {
    const h = L.history(montado(), 'Comida');
    assert.deepEqual(h.map((r) => [r.type, r.amount]), [['expense', D(18)]]);
  });
  it('Tirar o filtro de categoria', () => {
    assert.equal(L.history(montado(), null).length, 3);
  });
  it('Filtrar uma categoria sem registros', () => {
    const s = montado();
    assert.equal(L.history(s, 'Viagem').length, 0);
    assert.equal(L.historyEmptyMessage(s, 'Viagem'), 'Nenhum registro nesta categoria');
  });
  it('Compra na loja paga só com gift card aparece no filtro e soma no total [AJUSTADO]', () => {
    let s = gift(withOpening(), 'Adidas', 100, 5, 'Roupas');
    s = expense(s, 40, 'Roupas');
    const antes = catTotal(s, 'Roupas');
    s = shop(s, 'Adidas', 60, 60, 'Roupas');
    assert.ok(L.history(s, 'Roupas').some((r) => r.type === 'storePurchase' && r.amount === D(60)));
    assert.equal(catTotal(s, 'Roupas'), antes + D(60));
  });
});

describe('2.10 Editar registros', () => {
  it('Corrigir o valor de um gasto digitado errado', () => {
    let s = withOpening(1000);
    s = expense(s, 81, 'Comida');
    assert.equal(bal(s), D(919));
    s = must(L.updateRecord(s, idOf(s, 'expense'), { amount: D(18) }));
    assert.equal(bal(s), D(982));
    assert.equal(catTotal(s, 'Comida'), D(18));
  });
  it('Corrigir a categoria de um gasto', () => {
    let s = expense(withOpening(), 18, 'Comida');
    const antes = bal(s);
    s = must(L.updateRecord(s, idOf(s, 'expense'), { category: 'Presentes' }));
    assert.equal(catTotal(s, 'Comida'), 0);
    assert.equal(catTotal(s, 'Presentes'), D(18));
    assert.equal(bal(s), antes);
  });
  it('Corrigir o percentual de cashback de uma compra de gift card', () => {
    let s = gift(withOpening(1032), 'Gap', 50, 7);
    s = must(L.updateRecord(s, idOf(s, 'giftPurchase'), { percentBp: 1000 }));
    assert.equal(L.cashbackTotal(s), D(5));
    assert.equal(bal(s), D(987));
    assert.equal(L.netSpent(s), D(45));
  });
  it('Editar o valor da compra de um gift card', () => {
    let s = gift(withOpening(1032), 'Gap', 50, 7);
    s = must(L.updateRecord(s, idOf(s, 'giftPurchase'), { amount: D(60) }));
    assert.equal(L.cashbackTotal(s), D(4.2));
    assert.equal(bal(s), D(976.2));
    assert.equal(cardOf(s, 'Gap').balance, D(60));
    assert.equal(L.totalSpent(s), D(60));
  });
  it('Editar a categoria da compra de um gift card', () => {
    let s = gift(withOpening(), 'Gap', 50, 7, 'Roupas');
    const antes = bal(s);
    s = must(L.updateRecord(s, idOf(s, 'giftPurchase'), { category: 'Presentes' }));
    assert.equal(L.history(s, 'Presentes').length, 1);
    assert.equal(L.history(s, 'Roupas').length, 0);
    assert.equal(bal(s), antes);
  });
  it('Editar o valor total de uma compra na loja', () => {
    let s = shop(gift(withOpening(1032), 'Adidas', 100, 10), 'Adidas', 120, 100);
    const conta = bal(s), gasto = L.totalSpent(s);
    s = must(L.updateRecord(s, idOf(s, 'storePurchase'), { amount: D(130) }));
    assert.equal(bal(s), conta - D(10));
    assert.equal(L.totalSpent(s), gasto + D(10));
  });
  it('Editar quanto sai do gift card numa compra na loja', () => {
    let s = shop(gift(withOpening(1032), 'Adidas', 100, 10), 'Adidas', 120, 100);
    const conta = bal(s), gasto = L.totalSpent(s);
    s = must(L.updateRecord(s, idOf(s, 'storePurchase'), { giftPart: D(80) }));
    assert.equal(cardOf(s, 'Adidas').balance, D(20));
    assert.equal(bal(s), conta - D(20));
    assert.equal(L.totalSpent(s), gasto + D(20));
  });
  it('Recusar edição que deixaria o saldo da conta negativo', () => {
    let s = withOpening(50);
    s = expense(s, 10); // saldo 40
    refused(L.updateRecord(s, idOf(s, 'expense'), { amount: D(80) }), 'Saldo insuficiente na conta');
    assert.equal(s.records.find((r) => r.type === 'expense').amount, D(10));
  });
  it('Não reduzir o valor da compra de gift card abaixo do que já foi usado', () => {
    let s = shop(gift(withOpening(), 'Adidas', 100, 10), 'Adidas', 60, 60);
    refused(L.updateRecord(s, idOf(s, 'giftPurchase'), { amount: D(50) }), 'O valor não pode ser menor que o já usado');
  });
  it('Aporte e saldo inicial só têm valor e data editáveis', () => {
    let s = withOpening(1000);
    s = must(L.updateRecord(s, idOf(s, 'opening'), { amount: D(900), category: 'Comida', store: 'X' }));
    const r = s.records[0];
    assert.equal(r.amount, D(900));
    assert.equal(r.category, undefined);
    assert.equal(r.store, undefined);
  });
  it('A data de qualquer registro pode ser editada', () => {
    let s = expense(withOpening(), 10);
    s = must(L.updateRecord(s, idOf(s, 'expense'), { date: '2026-12-03' }));
    assert.equal(s.records.find((r) => r.type === 'expense').date, '2026-12-03');
    refused(L.updateRecord(s, idOf(s, 'expense'), { date: '03/12' }), 'Informe uma data válida');
  });
});

describe('2.10 Apagar registros', () => {
  it('Apagar um gasto sem pedir confirmação', () => {
    let s = expense(withOpening(985.5 + 18), 18);
    assert.equal(bal(s), D(985.5));
    s = must(L.deleteRecord(s, idOf(s, 'expense')));
    assert.equal(bal(s), D(1003.5));
    assert.equal(L.history(s).length, 1);
  });
  it('Apagar uma compra de gift card', () => {
    let s = gift(withOpening(1032), 'Gap', 50, 7);
    assert.equal(bal(s), D(985.5));
    s = must(L.deleteRecord(s, idOf(s, 'giftPurchase')));
    assert.equal(bal(s), D(1032));
    assert.equal(L.giftCards(s).length, 0);
    assert.equal(L.totalSpent(s), 0);
    assert.equal(L.cashbackTotal(s), 0);
  });
  it('Apagar uma compra na loja com gift card e conta', () => {
    let s = gift(withOpening(1032), 'Adidas', 100, 10);
    const antes = bal(s);
    s = shop(s, 'Adidas', 120, 100);
    assert.equal(cardOf(s, 'Adidas').balance, 0);
    s = must(L.deleteRecord(s, idOf(s, 'storePurchase')));
    assert.equal(bal(s), antes);
    assert.equal(cardOf(s, 'Adidas').balance, D(100));
  });
  it('Apagar uma compra na loja paga só com gift card', () => {
    let s = gift(withOpening(), 'Adidas', 100, 10);
    s = shop(s, 'Adidas', 60, 60);
    const conta = bal(s);
    assert.equal(cardOf(s, 'Adidas').balance, D(40));
    s = must(L.deleteRecord(s, idOf(s, 'storePurchase')));
    assert.equal(cardOf(s, 'Adidas').balance, D(100));
    assert.equal(bal(s), conta);
  });
  it('Apagar um aporte de dólar', () => {
    let s = add(withOpening(967.5), { type: 'topup', amount: D(200) });
    assert.equal(bal(s), D(1167.5));
    s = must(L.deleteRecord(s, idOf(s, 'topup')));
    assert.equal(bal(s), D(967.5));
  });
  it('Apagar um aporte que deixaria o saldo negativo [AJUSTADO: agora é permitido]', () => {
    let s = add(withOpening(100), { type: 'topup', amount: D(200) });
    s = expense(s, 250); // saldo 50
    assert.equal(bal(s), D(50));
    s = must(L.deleteRecord(s, idOf(s, 'topup')));
    assert.equal(bal(s), D(-150));
    // com saldo negativo, novos gastos seguem recusados e um aporte reabilita o saldo
    refused(L.addRecord(s, { type: 'expense', name: 'Almoço', amount: D(1), category: 'Comida', date: TODAY }), 'Saldo insuficiente na conta');
    s = add(s, { type: 'topup', amount: D(300) });
    assert.equal(bal(s), D(150));
  });
  it('Não apagar compra de gift card que já foi usado', () => {
    const s = shop(gift(withOpening(), 'Adidas', 100, 10), 'Adidas', 60, 60);
    refused(L.deleteRecord(s, idOf(s, 'giftPurchase')), 'Apague antes as compras na loja feitas com esse gift card');
  });
});

describe('2.11 Desfazer (estado imutável)', () => {
  it('Cada operação devolve um novo estado e preserva o anterior', () => {
    const antes = withOpening(985.5);
    const snapshot = JSON.stringify(antes);
    const depois = expense(antes, 18);
    assert.equal(JSON.stringify(antes), snapshot);
    assert.equal(bal(depois), D(967.5));
    assert.equal(bal(antes), D(985.5)); // desfazer = voltar ao estado anterior
  });
  it('Recusas não alteram o estado', () => {
    const s = withOpening();
    refused(L.deleteRecord(s, idOf(s, 'opening')), MSG.APAGAR_SALDO_INICIAL);
    assert.equal(s.records.length, 1);
  });
});

describe('Dinheiro e formatação', () => {
  it('formatUSD usa duas casas e separadores pt-BR', () => {
    assert.equal(formatUSD(103200), 'US$ 1.032,00');
    assert.equal(formatUSD(1234567), 'US$ 12.345,67');
    assert.equal(formatUSD(0), 'US$ 0,00');
    assert.equal(formatUSD(-2000), '-US$ 20,00');
  });
  it('parseMoney e parsePercent', () => {
    assert.equal(parseMoney('1.032,00'), 103200);
    assert.equal(parseMoney('18'), 1800);
    assert.equal(parseMoney('18,5'), 1850);
    assert.equal(parseMoney('33.33'), 3333);
    assert.equal(parseMoney('-20,00'), -2000);
    assert.equal(parseMoney(''), null);
    assert.equal(parseMoney('abc'), null);
    assert.equal(parseMoney('1,234'), null);
    assert.equal(parsePercent('7%'), 700);
    assert.equal(parsePercent('7,5'), 750);
    assert.equal(parsePercent(''), null);
  });
  it('cashback arredondado ao centavo, sem float', () => {
    assert.equal(cashbackOf(3333, 700), 233);
    assert.equal(cashbackOf(5000, 700), 350);
    assert.equal(cashbackOf(1, 5000), 1); // 0,5 centavo sobe
  });
});
