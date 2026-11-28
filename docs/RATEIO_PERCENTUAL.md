# Motor de rateio percentual — Issue #14

A fase 1 implementou o motor puro em
[`app/src/domain/rateio-percentual.ts`](../app/src/domain/rateio-percentual.ts).
A fase 2 integra esse motor ao registro de despesas, validação financeira e
persistência local. Ambos os motores permanecem inalterados e independentes de
React, Expo e SQLite. A seleção de percentuais nos formulários continua pendente;
as telas, componentes e navegação não foram modificados.

## Contrato

```ts
import { ratearPorPercentual } from '../app/src/domain/rateio-percentual.ts';
import type { ParticipantePercentual } from '../app/src/domain/rateio-percentual.ts';

const participantes: readonly ParticipantePercentual[] = [
  { participanteId: 'ana', percentualPontosBase: 5000 },
  { participanteId: 'bruno', percentualPontosBase: 3000 },
  { participanteId: 'carla', percentualPontosBase: 2000 },
];

const parcelas = ratearPorPercentual(10000, participantes);
// [
//   { participanteId: 'ana', valorCentavos: 5000 },
//   { participanteId: 'bruno', valorCentavos: 3000 },
//   { participanteId: 'carla', valorCentavos: 2000 },
// ]
```

Assinatura:

```ts
ratearPorPercentual(
  totalCentavos: number,
  participantes: readonly ParticipantePercentual[],
): readonly Readonly<ParcelaRateio>[]
```

- `totalCentavos`: inteiro seguro entre zero e `Number.MAX_SAFE_INTEGER`
  (`9007199254740991`), inclusive. Não recebe reais, texto ou `bigint`.
- `participantes`: array ordenado não vazio de objetos com `participanteId`
  e `percentualPontosBase`. Posições ausentes são inválidas.
- IDs: textos não vazios nem compostos apenas por espaços. São comparados
  exatamente, sem remover espaços ou mudar maiúsculas, como no motor igualitário.
  O motor não verifica cadastro em grupo ou vínculo com pagador.
- Pontos-base: inteiros de `0` a `10000`; `1` = 0,01%, `1250` = 12,50%,
  `3333` = 33,33% e `10000` = 100%. A soma deve ser **exatamente 10000**.
  Não há tolerância nem ajuste automático de pesos. Converter texto digitado
  para pontos-base será responsabilidade da integração futura.
- Zero centavos é válido, mas continua exigindo participantes e soma de 100%.
  Pessoas com 0% permanecem na saída com zero centavos.
- A saída contém somente ID e centavos, na ordem de entrada, com inteiros
  seguros não negativos cuja soma é exatamente o total. Reutiliza apenas o tipo
  `ParcelaRateio` existente; não chama nem modifica `ratearIgualmente`.
- A função não altera nem congela entradas. Cada chamada cria um novo array e
  novos objetos de parcela, congelados com `Object.freeze` e tipados como
  somente leitura, seguindo a convenção do núcleo modular.

Erros são lançados antes do cálculo, sem retornar parcelas parciais:

| Situação | Erro |
| --- | --- |
| Total inválido, inclusive tipo diferente de `number` | `RangeError` |
| Participantes fora de um array, elemento inválido ou ID inválido | `TypeError` |
| Lista vazia, peso inválido ou soma diferente de 10000 | `RangeError` |
| IDs duplicados, inclusive com peso zero | `Error` |

## Como os centavos são distribuídos

Para cada participante de peso `p`, o valor ideal é a fração exata
`totalCentavos × p / 10000`. A implementação não converte essa fração em um
decimal de ponto flutuante:

1. Converte total e pesos validados para `BigInt` **antes de multiplicar**.
2. A divisão inteira do produto por `10000` produz o piso da parcela;
   o módulo `% 10000` produz o numerador do resto, de `0` a `9999`.
3. Subtrai a soma dos pisos do total para descobrir quantos centavos faltam.
4. Ordena uma cópia dos cálculos por resto decrescente e, nos empates, pelo
   índice crescente de entrada. Cada um dos primeiros recebe mais um centavo.
5. Devolve as parcelas na ordem original, descartando os dados intermediários.

Exemplo: 100 centavos em 33,33%, 33,33% e 33,34%:

| Ordem | Peso | Produto | Piso em centavos | Resto | Parcela final |
| --- | --- | --- | --- | --- | --- |
| 1 | 3333 | 333300 | 33 | 3300 | 33 |
| 2 | 3333 | 333300 | 33 | 3300 | 33 |
| 3 | 3334 | 333400 | 33 | 3400 | 34 |

Os pisos somam 99. O centavo restante vai à terceira pessoa, que tem o maior
resto. Para 2 centavos com os mesmos pesos, os pisos são todos zero e os restos
são 6666, 6666 e 6668: a terceira recebe primeiro, depois a primeira vence o
empate com a segunda. Resultado na ordem original: `[1, 0, 1]`.
Maior percentual não implica maior resto: para 3 centavos em 50/30/20, os pisos
são `[1, 0, 0]`, os restos são `[5000, 9000, 6000]` e o resultado é `[1, 1, 1]`.

### Por que o total é preservado

Como os pesos somam 10000, a soma das frações ideais é exatamente o total.
Cada piso remove menos de um centavo. Portanto, a diferença entre o total e a
soma dos pisos é um inteiro não negativo menor que o número de participantes.
Distribuir esse número de centavos, um por pessoa na prioridade dos restos,
restaura exatamente o total. Cada parcela fica no piso ou no teto de sua quota.
Pessoas de 0% têm piso e resto zero; há restos positivos suficientes para todos
os centavos pendentes, então elas nunca recebem um centavo adicional.

Os produtos podem ultrapassar o limite exato de `number`, mesmo quando o total
é seguro. Por isso produtos, divisões, restos e soma de pisos usam `BigInt`.
Somente pisos e quantidade de centavos restantes são convertidos para `number`:
os primeiros nunca ultrapassam o total seguro; a segunda é menor que o tamanho
do array. Somar um centavo às parcelas selecionadas também não excede o total.
Pesos são somados como inteiros `number`: mesmo o tamanho máximo de um array
JavaScript (`2^32 − 1`) multiplicado por 10000 fica abaixo do limite seguro.
Nenhuma operação financeira utiliza frações de ponto flutuante.

O índice explícito no desempate torna o resultado determinístico sem depender
de ordenação por ID ou de detalhes de estabilidade de `sort`. A ordem confirmada
é preservada ao gravar e restaurar despesas. Complexidade: tempo
`O(n log n)` quando há restos a distribuir e espaço `O(n)`; sem centavos
pendentes, não há ordenação e o tempo é `O(n)`.

## Integração com despesas e SQLite — fase 2

`RateioDespesa`, em `modelos.ts`, é uma união discriminada por `modalidade`:

```ts
type RateioDespesa =
  | Readonly<{ modalidade: 'igualitario' }>
  | Readonly<{
      modalidade: 'percentual';
      participantes: readonly ParticipantePercentual[];
    }>;
```

Toda `Despesa` confirmada contém `rateio`. Para manter as chamadas anteriores
compatíveis, `NovaDespesa` aceita omitir esse campo: nesse caso o registro usa
o motor igualitário e salva `{ modalidade: 'igualitario' }` explicitamente.
Também é possível enviar essa configuração igualitária de forma explícita.

Exemplo completo de registro percentual, supondo grupo, sessão e participantes
previamente cadastrados, com instante permitido pela cronologia da sessão:

```ts
import { registrarDespesa } from '../app/src/domain/despesas.ts';

const atualizado = registrarDespesa(grupo, {
  id: 'despesa-percentual',
  sessaoId: 'encontro',
  descricao: 'Conta compartilhada',
  valorCentavos: 100,
  ocorridaEm: '2032-06-15T19:00:00Z',
  pagadorId: 'p1',
  consumidoresIds: ['p2', 'p3', 'p4'],
  rateio: {
    modalidade: 'percentual',
    participantes: [
      { participanteId: 'p2', percentualPontosBase: 3333 },
      { participanteId: 'p3', percentualPontosBase: 3333 },
      { participanteId: 'p4', percentualPontosBase: 3334 },
    ],
  },
});
// Parcelas confirmadas: p2 = 33, p3 = 33 e p4 = 34 centavos.
```

Os IDs de `rateio.participantes` devem coincidir **exatamente e na mesma ordem**
com `consumidoresIds`. A redundância preserva o contrato existente de consumidores
e permite rejeitar divergências sem inferir ou reordenar dados. Todos precisam
pertencer ao grupo, inclusive os de 0%. O pagador continua independente da lista
e não precisa consumir ou estar presente na sessão.

`calcularRateioDespesa`, no novo módulo `rateio-despesa.ts`, concentra a seleção
do motor e a cópia da configuração. É usado no registro, na validação financeira
e na leitura do JSON, evitando critérios diferentes entre essas etapas.
Os motores existentes continuam responsáveis pela matemática e pelas validações
de centavos, IDs e pesos. Configuração, lista de pesos e objetos de participantes
confirmados são copiados e congelados, assim como as parcelas.

`calcularResumoFinanceiro` recalcula as parcelas esperadas pelo motor selecionado
e compara IDs, ordem e valores com as parcelas registradas. Continua somando os
valores confirmados, verificando conservação e limites acumulados do grupo.
Uma despesa cuja soma das parcelas é correta mas a distribuição é incorreta
também é rejeitada. As sugestões de acerto continuam sem executar pagamentos.

### Compatibilidade e versão do banco

O SQLite continua usando a tabela `grupos`, com o grupo completo no campo JSON
`conteudo`. A configuração `rateio` é serializada junto com cada despesa, usando
somente textos e números inteiros; nenhum `BigInt` é persistido.

| Versão na abertura | Comportamento |
| --- | --- |
| 0 | Cria a tabela existente e define `PRAGMA user_version = 2`, na mesma transação. |
| 1 | Define apenas `user_version = 2`, em transação; não altera tabela, JSON, parcelas ou a coluna `versao` dos grupos. |
| 2 | Abre normalmente, sem executar migração. |
| Superior a 2 | Rejeita por pertencer a uma versão mais recente, sem reset ou downgrade. |

A versão 2 é necessária mesmo sem mudar colunas: o leitor v1 ignorava informações
novas do JSON e sempre reconstruía rateios igualitários. Ele poderia perder pesos
percentuais cujas parcelas coincidissem com as igualitárias. Como o aplicativo v1
já rejeita `user_version > 1`, o avanço da versão impede esse uso incompatível.
Não é seguro voltar ao aplicativo v1 após a migração; não há migração reversa
automática nem redução da versão do banco.

Na restauração, a **ausência de `rateio`** significa despesa igualitária antiga.
O domínio recebe uma configuração explícita em memória, mas a leitura não grava
nem altera o JSON original. O campo explícito é persistido somente no próximo
salvamento normal do grupo, respeitando a versão esperada da gravação.
`null`, objeto sem modalidade, modalidade desconhecida, percentual sem pesos ou
igualitário com `participantes` são erros, nunca motivos para assumir o padrão.
Nas chamadas TypeScript/JavaScript, `undefined` equivale a omitir `rateio`.

O fluxo existente de restauração reconstrói cada despesa pelas regras do domínio
e compara as parcelas calculadas com as armazenadas. Despesas antigas só são
aceitas se suas parcelas coincidirem exatamente com o motor igualitário, que
permanece inalterado. Não há arredondamento novo, redistribuição silenciosa nem
correção de parcelas históricas. Dados inconsistentes bloqueiam leitura/gravação,
sem excluir registros. A migração pode avançar o metadado da versão antes de
detectar JSON inconsistente na listagem; o conteúdo e a versão do registro
continuam intactos. Falhas na transação da migração revertem o avanço da versão.

### Arquivos da integração

| Arquivo | Alteração |
| --- | --- |
| `app/src/domain/modelos.ts` | União `RateioDespesa` e campo explícito em `Despesa`. |
| `app/src/domain/rateio-despesa.ts` (novo) | Seleção dos motores, leitura da configuração e conferência da lista de consumidores. |
| `app/src/domain/despesas.ts` | Registro das modalidades, com padrão compatível e configuração imutável. |
| `app/src/domain/financeiro.ts` | Conferência das parcelas por modalidade. |
| `app/src/data/restaurar-grupo.ts` | Leitura dos pesos e compatibilidade com despesas antigas. |
| `app/src/data/repositorio-grupos.ts` | Criação v2 e migração transacional v1 → v2. |
| `app/tests/despesas.test.mjs`, `financeiro.test.mjs` e `fixtures/nucleo.mjs` | Casos das duas modalidades, pesos, parcelas adulteradas, imutabilidade, limites e dados compartilhados de teste. |
| `app/tests/persistencia-rateio.test.mjs` (novo) e `persistencia.test.mjs` | SQLite real em memória/arquivo, recuperação, migração, rollback, versão futura e preservação de registros inválidos. |
| `app/tests/gestor-grupos.test.mjs` e `nucleo-integrado.test.mjs` | Fluxos com ambas as modalidades, saldos/acertos e falha de gravação sem publicar estado inválido. |
| `docs/RATEIO_PERCENTUAL.md`, `PERSISTENCIA_LOCAL.md`, `NUCLEO_MODULAR.md` e `ARQUITETURA.md` | Contratos, compatibilidade, exemplos e organização atualizados. |

Permanece futura a integração com o formulário
`app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/despesa.tsx`: seleção de modalidade,
campos de percentuais e conversão de texto para pontos-base inteiros.
Não foram adicionados dependentes, compensações entre grupos ou pagamentos reais.

## Execução e revisão

Em PowerShell, dentro de `app/`, com as dependências já instaladas e Node 24.12
ou superior, conforme o núcleo existente:

```powershell
# Somente os testes deste motor:
node --test tests/rateio-percentual.test.mjs

# Persistência das modalidades e compatibilidade:
node --test tests/persistencia-rateio.test.mjs

# Suíte completa, tipos e lint:
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint

# Para iniciar o aplicativo existente:
npx.cmd expo start
```

Os testes usam `node:test`, `node:assert/strict` e APIs nativas do Node, incluindo
SQLite para a persistência, sem novas dependências.
Além dos exemplos e entradas inválidas, verificam todas as 10001 distribuições
possíveis de pontos-base entre duas pessoas em três totais (inclusive o máximo
seguro), e combinações de três pessoas em oito totais. As propriedades verificadas
são soma exata com `BigInt`, quotas de piso/teto, prioridade dos restos,
desempate, ordem e limites. Há testes separados de imutabilidade e determinismo.

A branch de trabalho é `feat/rateio-percentual`, baseada em
`feat/navegacao-despesas`. As mudanças devem passar por revisão e PR para a
branch de integração acordada pela equipe; esta entrega não realiza merge.

Validação local da **fase 2**, em 28/11/2026, com Node 26.13.1:

- `npm.cmd test`: **142 testes aprovados, 0 falhas**, sendo 21 novos nesta fase.
- `npx.cmd tsc --noEmit`: código de saída 0, sem erros.
- `npm.cmd run lint`: código de saída 0, sem erros.
- `git diff --check`: sem erros de espaços em branco.

Os novos testes cobrem registro e validação das duas modalidades, configuração
imutável, saldos/acertos mistos, limites seguros, adulteração mantendo a soma,
SQLite real fechado e reaberto, leitura de JSON antigo, migração idempotente,
rollback e preservação dos dados inconsistentes. O aviso preexistente
`MODULE_TYPELESS_PACKAGE_JSON` permanece nos testes. Não houve execução física
no iPhone; os formulários continuam sem seleção de rateio percentual.

Validação histórica da fase 1, em 28/11/2026, com Node 26.13.1: `npm.cmd test` aprovou
**121 testes, sendo 26 novos**; `npx.cmd tsc --noEmit` e `npm.cmd run lint`
terminaram com código zero, sem erros. A primeira execução detectou uma
expectativa incorreta no novo teste de limite 50/30/20; os pisos e restos
foram conferidos e a expectativa corrigida antes da execução final aprovada.
O aviso preexistente `MODULE_TYPELESS_PACKAGE_JSON` continua aparecendo nos
testes e não impede sua execução. Não foi executado teste físico no iPhone;
este incremento ainda não é exposto na interface.
