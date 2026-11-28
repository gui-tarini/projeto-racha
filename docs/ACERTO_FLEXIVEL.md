# Acerto flexível — Issue #17, primeira etapa

Esta etapa implementa somente o motor puro de sugestões em
[`app/src/domain/acerto-flexivel.ts`](../app/src/domain/acerto-flexivel.ts).
Não altera `sugerirAcertos`, saldos, parcelas, despesas, SQLite ou telas.
A integração visual prevista na Issue #17 permanece para uma próxima etapa.
Não usa arquivos nem contratos da branch congelada `feat/rateio-percentual`.

## Contrato

```ts
import { sugerirPagamentosFlexiveis } from '../app/src/domain/acerto-flexivel.ts';
import { sugerirAcertos } from '../app/src/domain/financeiro.ts';

// O grupo já foi construído pelas funções existentes do domínio.
const exatas = sugerirAcertos(grupo);
const leves = sugerirPagamentosFlexiveis(exatas, 'leve');
const semArredondamento = sugerirPagamentosFlexiveis(exatas); // padrão: exato
```

Assinatura:

```ts
sugerirPagamentosFlexiveis(
  sugestoesExatas: readonly SugestaoTransferencia[],
  modalidade: 'exato' | 'leve' = 'exato',
): readonly SugestaoPagamentoFlexivel[]
```

A entrada usa o contrato existente `SugestaoTransferencia` de `modelos.ts`:
`grupoId`, `deParticipanteId`, `paraParticipanteId` e `valorCentavos`.
O motor importa esse tipo sem alterar o arquivo de modelos e não conhece React,
Expo, SQLite nem o estado do grupo. A função não verifica cadastro ou saldo:
seu chamador deve fornecer as sugestões exatas produzidas pelo domínio.

Cada resultado contém:

| Campo | Significado |
| --- | --- |
| `grupoId`, `deParticipanteId`, `paraParticipanteId` | Identificação e direção da transferência original. |
| `valorExatoCentavos` | Valor original, preservado integralmente. |
| `valorRecomendadoCentavos` | Proposta de pagamento, sempre positiva e menor ou igual ao valor exato. |
| `diferencaPendenteCentavos` | `valorExatoCentavos − valorRecomendadoCentavos`: quanto faltaria se a proposta fosse paga. |
| `modalidade` | Modo solicitado (`exato` ou `leve`), inclusive quando não houver arredondamento. |

As entradas não são alteradas nem congeladas. O resultado é um array novo com
objetos novos, todos congelados com `Object.freeze` e tipados como somente leitura.
A ordem e a quantidade de transferências são preservadas; nenhuma é agregada,
omitida, compensada ou redistribuída entre credores. Grupos distintos são tratados
independentemente, preservando seus IDs, sem compensar dívidas entre grupos.

## Regra de cálculo e decisões

- **Exato é o padrão:** recomendado igual ao exato e diferença zero. Não se ativa
  arredondamento por omissão do argumento.
- **Leve (R$ 1,00):** para valores a partir de 100 centavos, calcula o resto da
  divisão por 100 e subtrai esse resto. Isso arredonda para baixo ao real inteiro,
  sem produzir uma fração monetária em ponto flutuante.
- **Limite:** a diferença por transferência fica entre zero e 99 centavos,
  estritamente inferior a R$ 1,00. Não há tolerância configurável nesta etapa.
- **Dívidas pequenas:** entre 1 e 99 centavos, recomenda o valor exato. Subtrair
  os centavos resultaria em zero, então não se aplica o arredondamento.
- **Reais inteiros:** já são múltiplos de 100; o recomendado fica igual ao exato.
- **Modalidade no retorno:** representa a escolha do chamador. No modo leve,
  dívidas pequenas e valores inteiros continuam marcados como `leve`, com
  diferença zero, pois não houve troca de modo. A diferença indica se houve redução.

| Dívida exata | Modo | Recomendado | Diferença que permaneceria |
| --- | --- | --- | --- |
| R$ 33,33 | exato | R$ 33,33 | R$ 0,00 |
| R$ 33,33 | leve | R$ 33,00 | R$ 0,33 |
| R$ 33,99 | leve | R$ 33,00 | R$ 0,99 |
| R$ 1,01 | leve | R$ 1,00 | R$ 0,01 |
| R$ 1,00 | leve | R$ 1,00 | R$ 0,00 |
| R$ 0,99 | leve | R$ 0,99 | R$ 0,00 |
| R$ 0,01 | leve | R$ 0,01 | R$ 0,00 |

O cálculo trabalha somente com inteiros seguros. Não precisa de produtos nem
somas acumuladas: resto e subtração nunca aumentam o valor original, de modo
que recomendado e diferença continuam seguros até `Number.MAX_SAFE_INTEGER`.
No máximo seguro, `9007199254740991` centavos vira `9007199254740900`, deixando
91 centavos pendentes. Não é necessário `BigInt` no motor; os testes o usam
para conferir conservação exata e somas grandes independentemente.
Complexidade de tempo e espaço: `O(n)` para `n` transferências.

## Validação

- A modalidade precisa ser exatamente `exato` ou `leve`; valor inválido lança
  `RangeError`, mesmo com lista vazia. Omitir ou passar `undefined` usa `exato`.
- A entrada precisa ser um array. Lista vazia é válida, pois pode não haver acertos.
  Elementos devem ser objetos de transferência; posições ausentes são inválidas.
- IDs precisam ser textos não vazios nem compostos apenas por espaços. São
  preservados e comparados exatamente, sem remover espaços ou mudar maiúsculas,
  conforme a convenção existente do domínio.
- Origem e destino iguais são rejeitados com `Error`.
- Valores devem ser inteiros seguros **positivos**, como os retornados por
  `sugerirAcertos`. Zero não representa uma transferência pendente válida e é
  rejeitado com `RangeError`, assim como negativos, frações, valores não finitos,
  inseguros ou de tipos diferentes de `number`.
- Formatos e IDs inválidos lançam `TypeError`. Toda a lista é validada antes de
  criar propostas; não há retorno parcial ou alteração da entrada quando ocorre erro.

## Transparência e limites da sugestão

As propostas **não são pagamentos, quitações ou perdão**. A diferença é hipotética:
não altera o saldo atual. Mesmo depois de consultar ou alternar o modo, o grupo
continua com as dívidas exatas originais. Não se deve enviar o resultado novamente
como se fosse a entrada exata: para trocar de modo, use sempre `sugerirAcertos(grupo)`
ou sua lista original, sem substituir `valorCentavos` pelo recomendado.

O limite de 99 centavos é **por transferência**, não pelo total do grupo ou
por participante. Diversas transferências podem acumular uma diferença maior
que R$ 1,00; não há otimização global ou cancelamento dessas diferenças.
No exemplo de R$ 100 entre três consumidores, com o primeiro pagando tudo,
as parcelas permanecem 3334, 3333 e 3333 centavos. Os dois acertos exatos de
3333 podem gerar propostas de 3300, com 33 pendentes em cada uma (66 no total).

Na integração futura, mostrar recomendado, exato e diferença; identificar como
sugestão e evitar comunicar quitação. Campos de UI, formatação pt-BR, escolha de
modo e revisão no iPhone ficam para essa integração. Não foram implementados
pagamentos, Pix, tolerância de R$ 0,10, gravação de preferências ou migração de banco.

## Como executar e testar

Na pasta `app/`, com as dependências existentes e Node 24.12 ou superior,
conforme o ambiente de testes já adotado no projeto:

```powershell
# Apenas o motor flexível:
node --test tests/acerto-flexivel.test.mjs

# Suíte completa, tipos e lint:
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
```

Os testes usam ferramentas nativas do Node, sem adicionar dependências. Cobrem
ambos os modos, todas as dívidas de 1 a 99 centavos, restos de 1 e 99 centavos,
valores inteiros, múltiplas transferências, conservação e soma de diferenças,
limites seguros, imutabilidade, determinismo e entradas inválidas. Uma verificação
percorre os primeiros 10000 valores positivos e 201 valores próximos do limite
seguro em ambos os modos. Um teste usa o domínio existente para verificar que
parcelas, saldos e sugestões exatas não mudam após consultar as propostas.

Arquivos desta etapa: `app/src/domain/acerto-flexivel.ts`,
`app/tests/acerto-flexivel.test.mjs` e este documento. Trabalho local na branch
`feat/acerto-flexivel`, sem merge automático.

## Resultados da validação

Execução local em 28/11/2026, com Node 26.13.1, dentro de `app/`:

| Comando | Resultado real |
| --- | --- |
| `npm.cmd test` | 150 testes aprovados, 0 falhas; inclui os 23 novos testes desta etapa. Código de saída 0. |
| `npx.cmd tsc --noEmit` | Sem erros; código de saída 0. |
| `npm.cmd run lint` | Sem erros; código de saída 0. |

O aviso preexistente `MODULE_TYPELESS_PACKAGE_JSON` permanece na execução dos
testes e não impede sua conclusão. A configuração de módulos não foi alterada
para silenciá-lo. Não foi executado teste físico no iPhone; este motor ainda não
está integrado às telas. Nenhum arquivo existente foi modificado e nenhuma
dependência foi adicionada nesta etapa.
