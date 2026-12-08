# Cenários do BDD e status dos testes

Gerado por `npm run test:spec`. Itens "[AJUSTADO]" seguem decisões posteriores ao BDD (ver README).

```
▶ 2.1 Saldo da conta
  ✔ Informar o saldo inicial
  ✔ Editar o saldo inicial
  ✔ Não apagar o saldo inicial
  ✔ Adicionar dólar à conta
  ✔ Registrar algo antes de informar o saldo inicial (suposição)
  ✔ Recusar valor inválido: informar o saldo inicial com 0
  ✔ Recusar valor inválido: adicionar dólar com -2000
  ✔ Recusar valor inválido: adicionar dólar com null
✔ 2.1 Saldo da conta
▶ 2.2 Compra de gift card com cashback
  ✔ Comprar gift card da Gap com 7% de cashback
  ✔ Calcular o cashback: Gap 50 a 7%
  ✔ Calcular o cashback: Adidas 100 a 10%
  ✔ Calcular o cashback: Gap 33.33 a 7%
  ✔ Comprar gift card sem cashback [AJUSTADO: 0% agora é recusado]
  ✔ Comprar dois gift cards da mesma loja (saldos somam)
  ✔ Recusar compra maior que o saldo da conta
  ✔ Recusar compra sem loja
  ✔ Recusar compra sem categoria
  ✔ Recusar percentual inválido: -500
  ✔ Recusar percentual inválido: 12000
  ✔ Recusar percentual inválido: null
  ✔ Percentual 0% e 100% também são recusados [AJUSTADO]
  ✔ Recusar valor inválido na compra: 0
  ✔ Recusar valor inválido na compra: -1000
  ✔ Recusar valor inválido na compra: null
✔ 2.2 Compra de gift card com cashback
▶ 2.3 Compra na loja
  ✔ Pagar uma compra de US$ 120,00 com gift card e saldo da conta
  ✔ Valores exatos do BDD: conta 900 -> 880, gasto total 100 -> 120
  ✔ Pagar tudo com o gift card
  ✔ Pagar tudo com a conta, sem selecionar o gift card da loja
  ✔ Gift card zerado não aparece na escolha de loja
  ✔ Recusar parte do gift card maior que o saldo dele
  ✔ Recusar quando o resto não cabe no saldo da conta
  ✔ Recusar parte do gift card maior que o total da compra
  ✔ Recusar compra sem loja
  ✔ Recusar compra sem categoria, mesmo pagando tudo com gift card
  ✔ Recusar valor total inválido: 0
  ✔ Recusar valor total inválido: -6000
  ✔ Recusar valor total inválido: null
✔ 2.3 Compra na loja
▶ 2.4 Gasto direto
  ✔ Registrar um almoço pago direto da conta
  ✔ Registrar gastos em categorias diferentes: Comida
  ✔ Registrar gastos em categorias diferentes: Transporte
  ✔ Registrar gastos em categorias diferentes: Atrações
  ✔ Recusar gasto maior que o saldo da conta
  ✔ Recusar gasto sem categoria
  ✔ Recusar valor inválido no gasto: 0
  ✔ Recusar valor inválido no gasto: -1800
  ✔ Recusar valor inválido no gasto: null
✔ 2.4 Gasto direto
▶ 2.5 Categorias
  ✔ Ver as categorias padrão
  ✔ Criar uma categoria nova e usá-la
  ✔ Recusar categoria com nome repetido (sem diferenciar maiúsculas)
  ✔ Recusar categoria sem nome
  ✔ Não apagar categoria que já tem registros
  ✔ Apagar categoria sem registros
✔ 2.5 Categorias
▶ 2.6 Tela Início e visões de saldo
  ✔ Ver o saldo em caixa ao abrir o app
  ✔ Ver o saldo somado aos gift cards (Em caixa 1.032,00 -> Em caixa + gift cards 1.182,00; Adidas 100, Gap 50)
  ✔ Ver o saldo sem nenhum gift card ativo
  ✔ Ver os indicadores da viagem
  ✔ Total por categoria [AJUSTADO: a compra do gift card não entra na categoria]
  ✔ Abrir o app sem nenhum registro
✔ 2.6 Tela Início e visões de saldo
▶ 2.7 Aba Gift cards
  ✔ Ver só os gift cards ativos
  ✔ Ver todos os gift cards, inclusive os zerados
  ✔ Gift card que chega a zero passa para a visão Todos
  ✔ Comprar de novo numa loja com gift card zerado
✔ 2.7 Aba Gift cards
▶ 2.8 Orçamento limite
  ✔ Definir o orçamento em Ajustes e ver quanto resta
  ✔ O cashback devolve espaço no orçamento
  ✔ Sem orçamento definido o Início não mostra nada
  ✔ Alterar o orçamento em Ajustes
  ✔ Remover o orçamento em Ajustes
  ✔ Estourar o orçamento
  ✔ Recusar orçamento inválido: 0
  ✔ Recusar orçamento inválido: -10000
  ✔ Recusar orçamento inválido: null
✔ 2.8 Orçamento limite
▶ 2.9 Histórico e filtro por categoria
  ✔ Ver todos os registros (mais recente primeiro; saldo inicial por último)
  ✔ Filtrar o Histórico por categoria
  ✔ Tirar o filtro de categoria
  ✔ Filtrar uma categoria sem registros
  ✔ Compra na loja paga só com gift card aparece no filtro e soma no total [AJUSTADO]
✔ 2.9 Histórico e filtro por categoria
▶ 2.10 Editar registros
  ✔ Corrigir o valor de um gasto digitado errado
  ✔ Corrigir a categoria de um gasto
  ✔ Corrigir o percentual de cashback de uma compra de gift card
  ✔ Editar o valor da compra de um gift card
  ✔ Editar a categoria da compra de um gift card
  ✔ Editar o valor total de uma compra na loja
  ✔ Editar quanto sai do gift card numa compra na loja
  ✔ Recusar edição que deixaria o saldo da conta negativo
  ✔ Não reduzir o valor da compra de gift card abaixo do que já foi usado
  ✔ Aporte e saldo inicial só têm valor e data editáveis
  ✔ A data de qualquer registro pode ser editada
✔ 2.10 Editar registros
▶ 2.10 Apagar registros
  ✔ Apagar um gasto sem pedir confirmação
  ✔ Apagar uma compra de gift card
  ✔ Apagar uma compra na loja com gift card e conta
  ✔ Apagar uma compra na loja paga só com gift card
  ✔ Apagar um aporte de dólar
  ✔ Apagar um aporte que deixaria o saldo negativo [AJUSTADO: agora é permitido]
  ✔ Não apagar compra de gift card que já foi usado
✔ 2.10 Apagar registros
▶ 2.11 Desfazer (estado imutável)
  ✔ Cada operação devolve um novo estado e preserva o anterior
  ✔ Recusas não alteram o estado
✔ 2.11 Desfazer (estado imutável)
▶ Dinheiro e formatação
  ✔ formatUSD usa duas casas e separadores pt-BR
  ✔ parseMoney e parsePercent
  ✔ cashback arredondado ao centavo, sem float
✔ Dinheiro e formatação
▶ Nome do gasto
  ✔ Usa o texto de erro novo
  ✔ Recusar gasto sem nome
  ✔ Recusar nome só com espaços
  ✔ Recusar compra na loja sem nome
  ✔ O nome é guardado sem espaços nas pontas e limitado a 60 caracteres
  ✔ Dois gastos de mesmo valor e categoria se distinguem pelo nome
  ✔ Compra de gift card e aporte não pedem nome (e ignoram um nome enviado)
  ✔ Editar o nome de um gasto
  ✔ Não deixar o nome em branco ao editar
  ✔ Editar o nome da compra na loja
✔ Nome do gasto
▶ Dados antigos (sem nome)
  ✔ Registros salvos antes do campo Nome continuam carregando
  ✔ Registro antigo pode ser apagado, mas editar exige informar o nome
✔ Dados antigos (sem nome)
▶ PWA
  ✔ o service worker guarda todo arquivo de src/, css/ e icons/ usado pelo app
  ✔ o sw.js tem o marcador de versão trocado no deploy
  ✔ o manifest é válido e os ícones existem
  ✔ o index.html liga manifest, apple-touch-icon e modo standalone do iOS
  ✔ os caminhos do app são relativos (funciona em /gastos-orlando/)
✔ PWA
▶ Persistência local
  ✔ Os dados sobrevivem a recarregar o app
  ✔ Primeiro acesso começa vazio
  ✔ Dado corrompido não é apagado e o app começa limpo
  ✔ Estrutura inválida também é tratada como corrompida
  ✔ Guarda só centavos inteiros, sem totais derivados
  ✔ Falha ao gravar não altera o estado
✔ Persistência local
▶ Desfazer
  ✔ Desfazer um registro que acabou de salvar
  ✔ Desfazer uma edição
  ✔ Desfazer uma exclusão
  ✔ Só a última ação pode ser desfeita
  ✔ Depois que o aviso some, a alteração continua valendo
  ✔ Ação recusada não cria aviso de Desfazer nem muda nada
  ✔ Notifica quem escuta a cada mudança
✔ Desfazer
ℹ tests 129
ℹ pass 129
ℹ fail 0
```
