# Núcleo modular — Issue #8

O núcleo funciona em TypeScript puro, em memória, independente de React, Expo e
persistência. Reutiliza `ratearIgualmente()` sem alterar seu contrato. Não existem
nomes, IDs, valores, datas ou quantidades de demonstração no código de produção.
O [cenário do bar](CENARIO_BAR.md) é exercitado pelo teste integrado, com dados em
`app/tests/fixtures/bar.mjs`; outras combinações também são testadas.

A Issue #10 conectou esse núcleo à interface mobile e ao SQLite local, sem
alterar suas regras. Consulte [persistência e integração](PERSISTENCIA_LOCAL.md)
e o [README](../app/README.md) para executar o aplicativo.

## Organização e contratos

Todos os módulos abaixo ficam em `app/src/domain/`:

| Arquivo | Responsabilidade e funções públicas |
| --- | --- |
| `modelos.ts` | Tipos explícitos de grupo, participante, sessão, presença, despesa, resumo e sugestão. |
| `grupos.ts` | `criarGrupo`, `renomearGrupo`, `cadastrarParticipante`, `renomearParticipante`, `consultarParticipantes`, `obterParticipante`. |
| `sessoes.ts` | `iniciarSessao`, `obterSessao`, `registrarEntrada`, `registrarSaida`, `encerrarSessao`, `consultarPresentes`. Validação cronológica compartilhada com despesas. |
| `despesas.ts` | `sugerirConsumidores` e `registrarDespesa`, integradas aos motores de rateio igualitário e percentual. |
| `financeiro.ts` | `calcularResumoFinanceiro` calcula pago, consumo e saldo por participante; `sugerirAcertos` retorna propostas no mesmo grupo. |
| `validacoes.ts` | Texto não vazio, instantes ISO completos e somas seguras de centavos. |
| `rateio-igualitario.ts` | Motor existente, responsável pelas parcelas e validação de total e consumidores. |
| `rateio-percentual.ts` | Motor exato por pontos-base e maiores restos, implementado na Issue #14. |
| `rateio-despesa.ts` | Seleção de modalidade, cópia da configuração confirmada e validação da correspondência entre consumidores e pesos. |

`Grupo` contém seus participantes, sessões e despesas. Cada sessão contém seus
intervalos de presença. `grupoId` e `sessaoId` são derivados do contexto ao criar
os registros, evitando receber referências redundantes divergentes.
Cadastrar um participante já o associa ao grupo recebido. Não há cadastro global
de pessoas nesta etapa; IDs são únicos por tipo de entidade **dentro do grupo**.
Grupos com o mesmo ID em registros diferentes devem ser evitados por quem
mantiver a coleção de grupos, futuramente na camada de dados.

As funções recebem a versão atual de `Grupo` e retornam uma nova versão, sem
alterar a entrada. O chamador deve guardar o retorno. Objetos e coleções criados
pelo domínio são `readonly` e congelados com `Object.freeze`, incluindo parcelas
e consumidores. Consultas não alteram o estado. Os dados tipados devem ser
construídos pelas funções de domínio. Na Issue #10, a camada `data/` passou a
reconstruir e validar o JSON armazenado usando essas funções, fora do domínio.

Uso, com entradas fornecidas pelo chamador:

```ts
let grupo = criarGrupo(dadosDoGrupo);
grupo = cadastrarParticipante(grupo, dadosDoParticipante);
grupo = iniciarSessao(grupo, dadosDaSessao);
grupo = registrarEntrada(grupo, sessaoId, participanteId, entradaEm);
const sugestao = sugerirConsumidores(grupo, sessaoId, ocorridaEm);
// A UI futura apresenta a sugestão e obtém a seleção confirmada do usuário.
grupo = registrarDespesa(grupo, dadosDaDespesaComConsumidoresConfirmados);
const resumo = calcularResumoFinanceiro(grupo);
const acertos = sugerirAcertos(grupo);
```

`NovaDespesa` exige `id`, `sessaoId`, `descricao`, `valorCentavos`, `ocorridaEm`,
`pagadorId` e `consumidoresIds`. O resultado guarda também `grupoId` e `parcelas`.
Na Issue #14, `NovaDespesa` passou a aceitar `rateio` opcional: sua ausência
mantém o comportamento igualitário das chamadas anteriores. Toda `Despesa`
produzida pelo domínio ou restaurada dos dados locais contém `rateio` explícito,
igualitário ou percentual. Consulte o [contrato de rateio](RATEIO_PERCENTUAL.md)
para pesos, ordem, validação e compatibilidade com registros antigos.

## Decisões adotadas nesta entrega

1. **Identificação e nomes:** IDs são fornecidos pelo chamador, comparados
   exatamente e não podem ser vazios ou repetidos no mesmo tipo de entidade do
   grupo. Nomes/descrições devem ser textos não vazios. Nomes podem se repetir;
   renomear grupo ou participante preserva IDs e referências financeiras.
2. **Instantes:** strings ISO com data, segundos e `Z` ou deslocamento de fuso
   explícito, com até três casas de milissegundos. Datas impossíveis são rejeitadas;
   armazenamento em UTC normalizado (`.sssZ`), anos de quatro dígitos. Não há uso
   do relógio atual ou geração automática de datas/IDs no domínio. Formatação e
   moeda pertencem à futura apresentação; o núcleo só usa centavos.
3. **Cronologia:** entradas, saídas, despesas e encerramento não podem anteceder
   o início nem o último evento já registrado **naquela sessão**. Eventos com o
   mesmo instante são aceitos na ordem das chamadas. Consultas históricas são
   permitidas; antes do início ou depois do encerramento são rejeitadas. Em sessão
   aberta, consultas não são limitadas pelo relógio atual. Essa é uma limitação
   consciente do MVP: uma conta esquecida não pode ser registrada com seu horário
   original se ele anteceder o último evento da sessão. Suporte a lançamentos
   retroativos fica para uma evolução futura.
4. **Presença:** intervalo inclui a entrada e exclui a saída. Entrada duplicada,
   saída de ausente e saída no mesmo instante da entrada são rejeitadas. Retorno
   cria novo intervalo; pode ocorrer no instante da saída anterior. Consultas
   retornam membros em ordem de cadastro. Sessões têm históricos independentes;
   não há limite de uma sessão aberta por grupo.
5. **Encerramento:** exige todas as saídas explícitas e bloqueia novos registros
   na sessão encerrada. Uma sessão vazia pode terminar no instante de início.
   Consulta e cálculo financeiro continuam disponíveis após encerrar.
6. **Consumo:** sugestão por presença é separada da confirmação. O consumidor
   deve pertencer ao grupo, mas pode não estar presente. O pagador pertence ao
   grupo e pode estar ausente ou fora da seleção de consumo. Seleção vazia não é
   válida, mesmo com total zero. Mudanças posteriores de presença ou nomes não
   modificam despesas confirmadas. Não há edição/exclusão de despesas nesta etapa.
7. **Centavos:** total não negativo e inteiro seguro, validado pelo motor existente.
   Total zero é aceito. A ordem confirmada de consumidores é copiada e preservada,
   pois determina a distribuição de restos. A soma das despesas do grupo também
   deve caber em `Number.MAX_SAFE_INTEGER`; exceder esse limite lança erro antes
   de produzir uma nova versão do grupo.
8. **Finanças:** resumo inclui todos os membros, inclusive quem tem zero pago e
   consumido. Soma os pagamentos dos pagadores e parcelas dos consumidores;
   `saldoCentavos = pagoCentavos − consumoCentavos`. Confere total pago = consumo
   = despesas e soma dos saldos = zero. Rejeita referências, duplicatas e parcelas
   inconsistentes, inclusive ao receber cópias adulteradas de dados financeiros.
9. **Acertos:** percorre devedores e credores na ordem de cadastro, transferindo
   o menor valor restante entre cada par. Gera somente valores positivos, inteiros
   e dentro do mesmo grupo. É determinístico e liquida os saldos se as sugestões
   forem aplicadas; não promete minimizar o número de transferências. Não registra
   pagamentos reais nem altera o saldo ao consultar as sugestões.

Essas decisões resolvem os pontos necessários da Issue #8. Edição retroativa,
quitação registrada, moeda de exibição e política diferente de acertos exigem
novas tarefas. A Issue #8 não incluiu compensação entre grupos, dependentes,
rateio percentual, SQLite, backend, autenticação ou telas completas. As Issues
#10 e #14 adicionaram persistência/interface e rateio percentual, respectivamente,
preservando o núcleo isolado de React, Expo e SQLite.

## Testes e execução no Windows

Na pasta `app/`, com as dependências existentes instaladas e Node 24.12 ou superior:

```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
```

Validação histórica da Issue #8: **62 testes passaram**, incluindo os 25 anteriores;
verificação de tipos e lint concluídos sem erros. A implementação foi registrada
no commit [`aedf56b`](https://github.com/gui-tarini/projeto-racha/commit/aedf56b).
O andamento da revisão deve ser consultado no GitHub, a partir da
[Issue #8](https://github.com/gui-tarini/projeto-racha/issues/8).

Os testes das Issues #2 e #3 foram preservados. Os novos arquivos são:

- `grupos.test.mjs`: cadastro, associação, consulta, nomes editáveis, duplicatas,
  IDs inválidos e isolamento/imutabilidade.
- `sessoes.test.mjs`: entradas, saídas, retornos, limites dos intervalos, fusos,
  datas inválidas, estado encerrado, cronologia e sessões independentes.
- `despesas.test.mjs`: presença versus confirmação, pagador distinto, cópia de
  seleção/parcelas, referências inválidas, estados e limite monetário.
- `financeiro.test.mjs`: totais, saldos, conservação, vários credores/devedores,
  ausência de dívida, dados inconsistentes, limite de precisão e liquidação das
  sugestões. Inclui 432 combinações de quantidade e valor, com duas despesas cada.
- `nucleo-integrado.test.mjs`: cenário completo do bar até o encerramento e outro
  cenário com cinco pessoas, valores e seleção diferentes.
- `fixtures/bar.mjs` e `fixtures/nucleo.mjs`: dados e preparação exclusivos de testes.

`allowImportingTsExtensions` foi habilitado em `app/tsconfig.json` para aceitar os
imports explícitos `.ts` exigidos pela execução nativa do Node. O projeto continua
sem emissão de JavaScript pelo `tsc` e sem dependências novas. O aviso preexistente
do Node `MODULE_TYPELESS_PACKAGE_JSON` não impede executar os testes; a configuração
de módulos do aplicativo não foi modificada para silenciá-lo.

A Issue #10 implementou o fluxo na interface e a persistência isolada. Os testes
de domínio continuam executando sem banco ou servidor; os testes de dados usam
SQLite do Node, sem depender do bridge nativo. A validação física no Expo Go do
iPhone continua pendente neste ambiente Windows.
