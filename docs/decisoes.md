# Decisões posteriores ao BDD e à especificação de interface

Este documento registra o que foi decidido depois dos dois PDFs originais. **Onde houver conflito, vale este documento** (ele só muda os pontos listados; todo o resto segue o BDD e a especificação de interface). Cada decisão aponta o que ela substitui e qual teste a cobre.

Precedência geral: regras de negócio e valores = BDD; interface = especificação de interface (seção "Ajustes em relação ao BDD"); decisões deste documento prevalecem sobre os dois.

## 1. Regras de negócio

### D1. Cashback: faixa de 0% a 100% exclusivos
Substitui: BDD 2.2 "Comprar gift card sem cashback" e a regra 15 (0% a 100%).
- O percentual aceito é **maior que 0% e menor que 100%**. Aceita até duas casas decimais (ex.: 7,5%).
- O texto de erro **não mudou**: "Informe um percentual entre 0% e 100%". Vale para 0, 100, negativo, acima de 100 e vazio.
- O percentual é informado a cada compra de gift card (a última compra da loja vem preenchida na folha).
```gherkin
Esquema do Cenário: Recusar percentual fora da faixa
  Quando eu tento registrar a compra de um gift card da Gap de US$ 50,00 com <percentual> de cashback
  Então o app recusa e mostra "Informe um percentual entre 0% e 100%"
  Exemplos: | -5% | 0% | 100% | 120% | (vazio) |
```
Testes: `tests/bdd.test.js` ("Recusar percentual inválido", "Percentual 0% e 100% também são recusados", "Comprar gift card sem cashback").

### D2. Total por categoria: conta o que foi gasto, não a compra do gift card
Substitui: BDD regra 11, cenários 2.6 ("Ver os indicadores", "Total por categoria usa o valor bruto") e 2.9 ("Compra na loja paga só com gift card ... não soma no total").
- Entra no total da categoria: **gastos diretos** e **compras na loja pelo valor inteiro** (parte paga com gift card + parte paga pela conta).
- **Não entra** no total da categoria: a compra do gift card. Ela entra só no gasto total (e o cashback, no desconto do gasto líquido). Assim o mesmo dinheiro não é contado duas vezes. A categoria escolhida na compra do gift card serve para o filtro do Histórico.
- Um gift card sem uso não conta em nenhuma categoria.
```gherkin
Cenário: Gift card usado soma na categoria
  Dado um gift card da Adidas de US$ 100,00 e nenhum uso
  Então o total de "Roupas" é US$ 0,00
  Quando registro uma compra na loja Adidas de US$ 150,00 em "Roupas", com US$ 100,00 do gift card
  Então o total de "Roupas" é US$ 150,00
  E o gasto total aumenta apenas US$ 50,00 (a parte paga pela conta)
```
Testes: `tests/bdd.test.js` (2.3, 2.6 e 2.9, marcados "[AJUSTADO]"). Regra em `categoryAmountOf` (`src/domain/ledger.js`).

### D3. Apagar aporte pode deixar o saldo negativo
Substitui: BDD 2.10 "Não apagar um aporte que deixaria o saldo negativo" e a regra 16 (somente para exclusão de aporte).
- Apagar um aporte (inclusive o que deixaria o saldo negativo) **funciona sempre**. O saldo fica negativo, e o usuário repõe com "Adicionar dólar".
- Com saldo negativo: gastos e compras novos são recusados com "Saldo insuficiente na conta"; aporte é aceito.
- Editar um registro só é recusado se o saldo ficar negativo **e** pior do que antes.
- O saldo inicial continua não apagável.
```gherkin
Cenário: Apagar aporte deixando o saldo negativo
  Dado que adicionei US$ 200,00 e depois gastei até o saldo ser US$ 50,00
  Quando apago esse aporte
  Então o saldo da conta passa a ser US$ -150,00
  E um novo gasto é recusado com "Saldo insuficiente na conta"
```
Teste: `tests/bdd.test.js` ("Apagar um aporte que deixaria o saldo negativo [AJUSTADO]").

### D4. A data de qualquer registro pode ser editada
Complementa: BDD regra 22 e regra 18 (aporte e saldo inicial "só o valor").
- Todos os registros, inclusive aporte e saldo inicial, permitem editar **valor e data**. Categoria é editável onde existir; a loja não é editável.
- Data inválida ou vazia: "Informe uma data válida" (texto novo).
Teste: `tests/bdd.test.js` ("A data de qualquer registro pode ser editada").

### D5. Nome obrigatório em Gasto e Compra na loja
Novo (não existia no BDD).
- **Gasto** e **Compra na loja** têm um campo "Nome" obrigatório (até 60 caracteres, sem espaços nas pontas). Compra de gift card (identificada pela loja) e Adicionar dólar não têm nome.
- Sem nome ou só com espaços: "Informe o nome do gasto" (texto novo). O Salvar fica desabilitado.
- No Histórico, o nome é o título da linha; a categoria vai para o subtítulo.
- Registros salvos antes desse campo continuam válidos e aparecem pela categoria; editar um deles exige informar o nome. Apagar funciona normalmente.
```gherkin
Cenário: Recusar gasto sem nome
  Quando eu tento registrar um gasto de US$ 18,00 na categoria "Comida" sem nome
  Então o app recusa e mostra "Informe o nome do gasto"
  E nenhum gasto é registrado
```
Testes: `tests/nome.test.js`.

### D6. Gift card
- Comprar de novo numa loja com gift card zerado **soma e reativa** o saldo (BDD regra 9, confirmado).
- Pagar uma compra na loja com saldo de gift card e conta: o gift card só pode ser usado até o saldo dele; o resto sai da conta, sem cashback (BDD, confirmado).
- Apagar a única compra de um gift card (sem usos) o faz deixar de existir e devolve o valor à conta (BDD 2.10). Apagar a compra de um gift card já usado continua recusado: "Apague antes as compras na loja feitas com esse gift card".

### D7. Textos de erro: vale o BDD
Quando o BDD (tabela 3.1) e a especificação de interface divergem, vale o BDD:
- Gift card já usado: "Apague antes as compras na loja feitas com esse gift card" (e não "Apague os usos primeiro").
- Categoria com registros: "Essa categoria tem registros e não pode ser apagada" (e não "Essa categoria está em uso").

### D8. Suposições do BDD
Todos os itens marcados "(suposição)" no BDD foram revisados com o dono do app e estão confirmados como escritos, exceto os que as decisões D1 a D3 mudam.

## 2. Textos novos (fora da tabela 3.1 do BDD)
| Situação | Texto |
|---|---|
| Gasto ou compra na loja sem nome | Informe o nome do gasto |
| Data vazia ou inválida | Informe uma data válida |
| Saldo inicial já informado (não ocorre pela interface) | O saldo inicial já foi informado |
| Falha ao gravar no aparelho | Não foi possível salvar no aparelho |
| Dados salvos ilegíveis ao abrir | Os dados salvos estavam ilegíveis. Uma cópia foi guardada no aparelho. |
| Armazenamento do navegador indisponível | Armazenamento do navegador indisponível: nada será salvo. |

## 3. Técnicas e de interface
- **Armazenamento:** `localStorage`, chave `gastos-orlando:v1`, só centavos inteiros e a lista de registros (nada de totais). Dado ilegível é copiado para `gastos-orlando:corrompido` em vez de apagado.
- **Percentual:** guardado em pontos-base (7% = 700).
- **Arredondamento do cashback:** meio centavo sobe, em aritmética inteira.
- **Desfazer:** um nível, cerca de 4 segundos; abrir um novo registro encerra a janela do aviso anterior.
- **Acessibilidade extra:** o formulário de edição tem o botão "Apagar registro" (alternativa ao deslizar, para VoiceOver). Linhas do Histórico mostram a categoria no subtítulo.
- **Vibração:** `navigator.vibrate` quando existe; no iPhone, o interruptor nativo do Safari 17.4 ou mais novo. Opcional.
- **Armazenamento persistente:** o app pede `navigator.storage.persist()`; o Safari pode ignorar.
- **Publicação:** GitHub Pages por GitHub Actions (`.github/workflows/deploy.yml`), no branch padrão atual. O service worker troca de versão a cada deploy; a nova versão vale na próxima abertura do app.
- **Ícone:** `$` branco com avião sobre azul degradê (`icons/`, gerado por `scripts/make-icons.mjs`).

## 4. Pendências (aguardam decisão do dono)
1. **Contraste dos tokens:** texto branco sobre `cor-destaque` (4,02:1 no claro, 3,65:1 no escuro), azul sobre branco (4,02:1) e `cor-entrada` sobre branco (4,41:1) ficam abaixo do mínimo de 4,5:1. Hoje usamos os tokens exatos. Proposta: escurecer o azul só em botões e abas ativas (ex.: `#0062CC`, 5,8:1) e o verde de entrada.
2. **Backup em JSON** (exportar e importar, em Ajustes), por causa do risco de o Safari apagar dados. Não implementado sem aprovação.
3. **Apagar compra de gift card:** a resposta sobre manter o gift card ficou ambígua. Está implementado como no BDD (D6). Se a intenção for outra, descrever o comportamento desejado.
