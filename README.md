# Gastos Orlando — controle de gastos da viagem aos EUA

PWA pessoal (iPhone), dados só no aparelho. **Estado atual: etapas 1 (domínio), 2 (persistência) e 3 (telas) concluídas. Falta a etapa 4 (PWA/offline e acabamento).**

## Testar
```bash
npm test          # Node 22, sem dependências
npm run test:spec # saída detalhada
```
Status de cada cenário do BDD: `docs/cenarios-bdd.md`.

## Rodar no navegador
Os módulos ES exigem um servidor (não abre por `file://`):
```bash
python3 -m http.server 8000   # depois abra http://localhost:8000
```
Teste de fumaça no navegador (Playwright, percorre todos os fluxos e salva capturas em `.shots/`):
```bash
node scripts/smoke.mjs
```

## Estrutura
- `src/domain/` funções puras: `ledger.js` (regras, seletores, mutações), `money.js` (centavos, formatação, cashback), `messages.js` (textos exatos).
- `src/storage/store.js` localStorage injetável, estado da app e "Desfazer" de um nível. Dado ilegível é copiado para `gastos-orlando:corrompido` em vez de apagado.
- `src/ui/` telas (`screens.js`), folha de registro (`sheet.js`), aviso Desfazer (`toast.js`), campo de dinheiro, utilitários.
- `src/main.js` liga tudo: estado da interface, eventos, deslizar para apagar.
- `css/tokens.css` tokens da especificação; `css/app.css` estilos.
- `tests/` cenários do BDD (`bdd.test.js`) e persistência/desfazer (`storage.test.js`).

## Decisões posteriores ao BDD
- Cashback: percentual maior que 0% e menor que 100% (0% e 100% são recusados), informado a cada compra de gift card.
- Total por categoria (confirmado): conta tudo o que é gasto na categoria, seja pago com gift card ou com a conta (compras na loja pelo valor inteiro). Gift card ainda não usado não conta na categoria; a compra dele entra só no gasto total.
- Apagar aporte é permitido mesmo deixando o saldo negativo; novos gastos continuam recusados até repor.
- A data de qualquer registro pode ser editada.
- Textos de erro: valem os do BDD (tabela 3.1).

## Publicar (GitHub Pages)
O deploy é feito por `.github/workflows/deploy.yml` a cada push na branch padrão do repositório (hoje `claude/affectionate-lovelace-nesad1`; `main` também dispara, se existir) (ou manualmente em Actions > Deploy no GitHub Pages > Run workflow). Ele roda os testes e publica só os arquivos do app.
Configuração única: no repositório, Settings > Pages > Build and deployment > Source = **GitHub Actions**.
O endereço fica `https://<usuario>.github.io/gastos-orlando/`. Todos os caminhos do app são relativos, então funciona nesse subcaminho.
