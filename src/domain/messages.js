// Textos exatos (BDD, tabela 3.1). Não altere palavras nem pontuação.
export const MSG = Object.freeze({
  VALOR: 'Informe um valor maior que zero',
  SALDO_CONTA: 'Saldo insuficiente na conta',
  SALDO_GIFT: 'Saldo do gift card insuficiente',
  PARTE_GIFT: 'A parte do gift card não pode passar do valor da compra',
  GIFT_MENOR_USADO: 'O valor não pode ser menor que o já usado',
  CATEGORIA_REPETIDA: 'Essa categoria já existe',
  SEM_CATEGORIA: 'Escolha uma categoria',
  PERCENTUAL: 'Informe um percentual entre 0% e 100%',
  SEM_LOJA: 'Informe a loja',
  SEM_NOME: 'Informe um nome',
  SEM_NOME_GASTO: 'Informe o nome do gasto', // novo (pedido depois do BDD)
  APAGAR_SALDO_INICIAL: 'O saldo inicial não pode ser apagado',
  SEM_SALDO_INICIAL: 'Informe o saldo inicial antes de registrar',
  CATEGORIA_EM_USO: 'Essa categoria tem registros e não pode ser apagada',
  APAGAR_GIFT_USADO: 'Apague antes as compras na loja feitas com esse gift card',
  FILTRO_VAZIO: 'Nenhum registro nesta categoria',
  SEM_GIFT: 'Nenhum gift card',
  // Textos novos (não estão no BDD): data inválida e saldo inicial repetido.
  DATA: 'Informe uma data válida',
  SALDO_INICIAL_JA_INFORMADO: 'O saldo inicial já foi informado',
});

export const excedido = (formatado) => `Orçamento excedido em ${formatado}`;
