# Gastos Orlando — controle de gastos da viagem aos EUA

PWA pessoal (iPhone), dados só no aparelho. **Estado atual: etapa 1 (domínio + testes).**

## Testar
```bash
npm test          # Node 22, sem dependências
npm run test:spec # saída detalhada
```
Status de cada cenário do BDD: `docs/cenarios-bdd.md`.

## Estrutura
- `src/domain/` funções puras: `ledger.js` (regras, seletores, mutações), `money.js` (centavos, formatação, cashback), `messages.js` (textos exatos).
- `tests/` cenários do BDD.

## Decisões posteriores ao BDD
- Cashback: percentual maior que 0% e menor que 100% (0% e 100% são recusados), informado a cada compra de gift card.
- Total por categoria = gastos diretos + compras na loja (valor inteiro). A compra do gift card entra no gasto total, não na categoria (evita contar duas vezes).
- Apagar aporte é permitido mesmo deixando o saldo negativo; novos gastos continuam recusados até repor.
- A data de qualquer registro pode ser editada.
- Textos de erro: valem os do BDD (tabela 3.1).
