# Motor de rateio percentual — Issue #14

Esta entrega implementa apenas o motor puro em
[`app/src/domain/rateio-percentual.ts`](../app/src/domain/rateio-percentual.ts).
Não depende de React, Expo ou SQLite e não altera telas, modelos de despesas,
persistência ou o algoritmo igualitário. Atende ao cálculo do RF-07; sua utilização
no aplicativo depende da integração descrita abaixo.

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
precisará ser preservada ao gravar e restaurar despesas. Complexidade: tempo
`O(n log n)` quando há restos a distribuir e espaço `O(n)`; sem centavos
pendentes, não há ordenação e o tempo é `O(n)`.

## Integração futura — fora desta entrega

Hoje `registrarDespesa`, a validação financeira e a reconstrução dos dados
recalculam parcelas pelo motor igualitário. Substituir somente as parcelas
por resultados percentuais pode causar rejeição na gravação ou ao reabrir o app.
A fase seguinte deverá evoluir os contratos juntos, preservando os registros
igualitários antigos:

| Arquivo | Alteração necessária na integração |
| --- | --- |
| `app/src/domain/modelos.ts` | Representar a estratégia por tipo discriminado (igualitária ou percentual), com pesos inteiros e ordem confirmada. Preservar a distinção entre pagador e consumidores. |
| `app/src/domain/despesas.ts` | Evoluir `NovaDespesa` e `registrarDespesa` para validar a estratégia e os membros do grupo e chamar o motor correspondente, copiando os pesos confirmados. |
| `app/src/domain/financeiro.ts` | Validar as parcelas conforme a estratégia registrada, sem presumir rateio igualitário em `validarDespesaFinanceira`. Manter as verificações de conservação e limites acumulados do grupo. |
| `app/src/data/restaurar-grupo.ts` | Ler e validar estratégia, pesos e ordem, reconstruir com o motor correspondente e comparar parcelas. Tratar explicitamente registros antigos sem estratégia como igualitários; rejeitar estratégia desconhecida e dados inconsistentes sem corrigir valores silenciosamente. |
| `app/src/data/repositorio-grupos.ts` | Revisar a compatibilidade do JSON gravado e lido e definir a evolução do formato persistido. Avaliar versionamento/migração antes de aceitar o novo contrato; não presumir mudança de tabelas. |
| `app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/despesa.tsx` | Após domínio e persistência compatíveis, incluir seleção de estratégia e campos de percentuais, convertendo texto para pontos-base inteiros sem `parseFloat`. |
| `app/tests/despesas.test.mjs`, `financeiro.test.mjs`, `persistencia.test.mjs`, `gestor-grupos.test.mjs` e `nucleo-integrado.test.mjs` | Cobrir despesas das duas estratégias no mesmo grupo, saldos/acertos, rejeição de adulteração, ida e volta pelo SQLite e leitura de registros antigos sem modificar parcelas confirmadas. |

Essas alterações são orientações para a fase 2, não uma migração executada.
O motor não registra pagamentos nem cria dependentes ou compensações entre grupos.

## Execução e revisão

Em PowerShell, dentro de `app/`, com as dependências já instaladas e Node 24.12
ou superior, conforme o núcleo existente:

```powershell
# Somente os testes deste motor:
node --test tests/rateio-percentual.test.mjs

# Suíte completa, tipos e lint:
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint

# Para iniciar o aplicativo existente:
npx.cmd expo start
```

Os testes usam apenas `node:test` e `node:assert/strict`, sem novas dependências.
Além dos exemplos e entradas inválidas, verificam todas as 10001 distribuições
possíveis de pontos-base entre duas pessoas em três totais (inclusive o máximo
seguro), e combinações de três pessoas em oito totais. As propriedades verificadas
são soma exata com `BigInt`, quotas de piso/teto, prioridade dos restos,
desempate, ordem e limites. Há testes separados de imutabilidade e determinismo.

A branch de trabalho é `feat/rateio-percentual`, baseada em
`feat/navegacao-despesas`. As mudanças devem passar por revisão e PR para a
branch de integração acordada pela equipe; esta entrega não realiza merge.

Validação local em 28/11/2026, com Node 26.13.1: `npm.cmd test` aprovou
**121 testes, sendo 26 novos**; `npx.cmd tsc --noEmit` e `npm.cmd run lint`
terminaram com código zero, sem erros. A primeira execução detectou uma
expectativa incorreta no novo teste de limite 50/30/20; os pisos e restos
foram conferidos e a expectativa corrigida antes da execução final aprovada.
O aviso preexistente `MODULE_TYPELESS_PACKAGE_JSON` continua aparecendo nos
testes e não impede sua execução. Não foi executado teste físico no iPhone;
este incremento ainda não é exposto na interface.
