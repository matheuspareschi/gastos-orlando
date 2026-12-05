# Gastos Orlando — controle de gastos da viagem aos EUA

PWA pessoal (iPhone), dados só no aparelho. **Estado atual: etapas 1 (domínio + testes) e 2 (persistência local) concluídas.**

## Testar
```bash
npm test          # Node 22, sem dependências
npm run test:spec # saída detalhada
```
Status de cada cenário do BDD: `docs/cenarios-bdd.md`.

## Estrutura
- `src/domain/` funções puras: `ledger.js` (regras, seletores, mutações), `money.js` (centavos, formatação, cashback), `messages.js` (textos exatos).
- `src/storage/store.js` localStorage injetável, estado da app e "Desfazer" de um nível. Dado ilegível é copiado para `gastos-orlando:corrompido` em vez de apagado.
- `tests/` cenários do BDD (`bdd.test.js`) e persistência/desfazer (`storage.test.js`).

## Decisões posteriores ao BDD
- Cashback: percentual maior que 0% e menor que 100% (0% e 100% são recusados), informado a cada compra de gift card.
- Total por categoria (confirmado): conta tudo o que é gasto na categoria, seja pago com gift card ou com a conta (compras na loja pelo valor inteiro). Gift card ainda não usado não conta na categoria; a compra dele entra só no gasto total.
- Apagar aporte é permitido mesmo deixando o saldo negativo; novos gastos continuam recusados até repor.
- A data de qualquer registro pode ser editada.
- Textos de erro: valem os do BDD (tabela 3.1).
