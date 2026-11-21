# Racha — Requisitos do produto
Versão 0.1 · 21/11/2026 · Documento em validação

## Visão
Aplicativo mobile para registrar e dividir despesas em grupos (rolês, viagens, moradia) e sessões temporais. A presença num evento sugere participantes de uma despesa, mas o usuário pode corrigir a seleção. Saldo indica diferença entre valor pago e valor consumido. Compensações podem reduzir transferências necessárias.

## Requisitos funcionais
- **RF-01 [MVP]** Criar grupos e cadastrar participantes.
- **RF-02 [MVP]** Iniciar, encerrar e consultar uma sessão de gastos.
- **RF-03 [MVP]** Registrar entrada e saída de participantes durante a sessão.
- **RF-04 [MVP]** Registrar despesa com descrição, valor, data/hora, pagador e participantes do rateio.
- **RF-05 [MVP]** Sugerir participantes conforme presença, com alteração manual.
- **RF-06 [MVP]** Dividir uma despesa igualmente entre participantes selecionados.
- **RF-07 [MVP]** Dividir uma despesa por porcentagem, totalizando 100%.
- **RF-08 [MVP]** Calcular saldo de cada participante e sugestões de acerto.
- **RF-09 [MVP]** Persistir os registros localmente na demonstração.
- **RF-10 [Posterior]** Definir dependentes cujos custos são atribuídos ao responsável.
- **RF-11 [Posterior]** Compensar dívidas de grupos diferentes com autorização.
- **RF-12 [Posterior]** Corrigir históricos, registrar pagamentos parciais e sincronizar celulares.

## Requisitos não funcionais
- **RNF-01** Interface utilizável em smartphone.
- **RNF-02** Valores calculados em centavos inteiros ou decimal exato.
- **RNF-03** Rateios devem preservar o valor total, inclusive no arredondamento.
- **RNF-04** Cálculos financeiros isolados da interface e cobertos por testes.
- **RNF-05** Não expor senhas, tokens ou dados pessoais no GitHub.
- **RNF-06** Código legível, dividido por responsabilidades e documentado.
- **RNF-07** Dados devem persistir após encerrar o aplicativo, no limite da estratégia de armazenamento escolhida.

## Regras de negócio
- **RN-01** Saldo líquido = total pago − total atribuído ao consumo, ajustado pelas quitações registradas.
- **RN-02** Presença na sessão não implica consumo: a seleção de participantes do rateio pode ser editada.
- **RN-03** O pagador de uma despesa pode ser diferente dos consumidores.
- **RN-04** Percentuais do mesmo rateio somam 100%.
- **RN-05** A soma das parcelas deve coincidir exatamente com a despesa, distribuindo centavos residuais de forma determinística.
- **RN-06** Compensação de saldos não executa pagamentos.
- **RN-07** Compensação entre grupos somente após autorização explícita (modelo de autorização a detalhar).
- **RN-08** Custos de dependentes são atribuídos ao participante responsável (detalhamento a validar).

## Cenário de aceitação do MVP
Ana e Bruno entram no bar e dividem R$ 100 (R$ 50 cada). Carla e Diego entram depois; os quatro dividem outra despesa de R$ 100 (R$ 25 cada). A participação final é R$ 75 para Ana e Bruno, R$ 25 para Carla e Diego. O sistema registra quem pagou e apresenta saldos e sugestões de acerto.

## Fora do escopo inicial
Integrações bancárias/Pix, leitura de comprovantes por IA, apps nativos separados e sincronização em tempo real entre celulares.

## Decisões pendentes
Detalhes de autorização entre grupos, edição retroativa de sessões, permissões individuais, responsabilidades em dependências e estratégia definitiva de armazenamento/autenticação.
