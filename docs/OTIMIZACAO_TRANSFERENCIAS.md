# Otimização de transferências — Issue #19, núcleo

## Escopo e contrato

Implementação pura em `app/src/domain/otimizacao-transferencias.ts`, sem alterar
os motores das Issues #17/#18, despesas, parcelas, pagamentos, ajustes, SQLite ou
telas. Um plano é uma lista de **sugestões**, não uma execução ou quitação.
Todos os participantes com saldo pendente fazem parte do cálculo de um único
grupo. Não há compensação entre grupos, rotas bloqueadas ou preferências de credor.

O problema de minimizar globalmente transferências é computacionalmente difícil;
há prova de NP-dificuldade na literatura. Por isso a busca exata possui limite
fixo e não é executada para grupos grandes.
[Pătcaş, 2012, artigo original](https://www.emis.de/journals/AMAPN/vol28_2/28_21.pdf).

```ts
import {
  otimizarTransferencias,
  sugerirAcertosOtimizados,
  sugerirAcertosOtimizadosFlexiveis,
} from '../app/src/domain/otimizacao-transferencias.ts';

// Grupo e histórico construídos pelo núcleo da Issue #18:
const plano = sugerirAcertosOtimizados(grupo, historico);
const exibicao = sugerirAcertosOtimizadosFlexiveis(grupo, historico, 'leve');

// API pura de saldos, útil para testes e cenários independentes:
const exemplo = otimizarTransferencias('grupo', [
  { participanteId: 'ana', saldoPendenteCentavos: -2000 },
  { participanteId: 'bruno', saldoPendenteCentavos: -3000 },
  { participanteId: 'diego', saldoPendenteCentavos: 3000 },
  { participanteId: 'carla', saldoPendenteCentavos: 2000 },
]);
// exemplo.transferenciasAtuais.length === 3
// exemplo.transferencias.length === 2
```

| Função | Entrada e resultado |
| --- | --- |
| `otimizarTransferencias(grupoId, saldos, estrategia = 'auto')` | IDs e saldos pendentes inteiros seguros; devolve plano e metadados. Na API direta, o chamador é responsável pela origem e elegibilidade desses saldos. |
| `sugerirAcertosOtimizados(grupo, historico, estrategia = 'auto')` | Chama `calcularSaldosPendentes` da Issue #18 uma vez e otimiza sua projeção. Esta é a entrada indicada para o aplicativo. |
| `sugerirAcertosOtimizadosFlexiveis(grupo, historico, modalidade = 'exato', estrategia = 'auto')` | Retorna `{ plano, sugestoes }`; as sugestões usam o motor de arredondamento da Issue #17 depois da otimização. |

Resultado da otimização:

- `transferenciasAtuais`: referência exata por ordem de participantes, equivalente
  ao critério de `sugerirAcertosPendentes`, que permanece disponível e inalterado.
- `transferencias`: plano exato selecionado; nunca tem mais transferências que a
  referência, nem elimina centavos.
- `metodo`: `atual`, `exato` ou `heuristico`, indicando como o plano foi selecionado.
- `otimoComprovado`: certifica **apenas a quantidade mínima de transferências**.
  Não indica pagamento, consentimento, recebimento ou quitação.
- `participantesAtivos`: quantidade de saldos diferentes de zero.
- `limiteInferiorTransferencias`: maior entre número de devedores e de credores.
- `estadosExatosAvaliados`: zero fora da busca exata; caso contrário, `2^n − 1`.

Entradas não são alteradas nem congeladas. Resultado, listas e transferências
são novos objetos congelados. IDs são comparados exatamente. A ordem recebida
faz parte do contrato: decide empates e preserva o plano atual quando não há
redução de quantidade. Mesmos IDs, valores e ordem produzem o mesmo resultado,
inclusive em cópias das entradas. Reordenar participantes pode mudar rotas e
desempates; a quantidade ótima exata continua a mesma.

## Estratégias, limites e fallback

| Estratégia | Comportamento |
| --- | --- |
| `auto` (padrão) | Busca exata até 16 ativos; acima disso, heurística com comparação à referência. |
| `atual` | Mantém as transferências pela ordem recebida; nenhuma busca combinatória. |
| `exata` | Busca exata; mais de 16 ativos gera `RangeError`, sem fingir prova de otimalidade. |
| `heuristica` | Ordena devedores e credores pelos valores iniciais absolutos decrescentes e liquida em sequência, com empate pelo índice original. |

Heurística só substitui a referência se usar **estritamente menos** transferências.
Se for igual ou pior, o retorno mantém o plano atual e `metodo: 'atual'`.
Depois da seleção, os dois planos são conferidos com `BigInt`: direção correta,
valores positivos/seguros, nenhum pagamento acima do saldo restante e todos os
saldos zerados hipoteticamente pela execução integral do plano exato.

Uma solução que atinge `max(devedores, credores)` também tem prova de mínimo,
mesmo se encontrada pela heurística ou pelo método atual: cada devedor precisa
enviar e cada credor precisa receber em pelo menos uma transferência. Fora desse
certificado e da busca exata, `otimoComprovado` é falso.

Saldo individual inválido, ID duplicado, lista com posição ausente, estratégia
desconhecida ou soma diferente de zero são erros. **Não existe fallback que
conserte dados inconsistentes**. No modelo sem restrições de rotas, qualquer lista
válida com soma zero admite solução; a ausência de solução é representada pela
rejeição da entrada desequilibrada. Lista vazia/todos zerados gera plano vazio.

## Algoritmo exato e prova

Retiramos apenas os saldos zero. Para os `n` participantes restantes, procuramos
uma partição no maior número `k` de componentes cuja soma é zero. Cada componente
pode ser liquidado por ordem em no máximo `tamanho − 1` transferências.

Um plano qualquer conecta participantes em componentes. Como não há transferência
entre componentes distintos, cada um precisa somar zero. Um componente conectado
com `tamanho` participantes precisa de pelo menos `tamanho − 1` arestas. Portanto,
o mínimo é `n − k`, onde `k` é o maior número possível de componentes de soma zero.

O código encontra `k` por programação dinâmica sobre máscaras de subconjuntos:

```text
soma[mascara] = soma dos saldos dos participantes incluídos
grupos[0] = 0
grupos[mascara] = máximo de grupos[mascara sem i], para cada i incluído
                 + 1 se soma[mascara] for zero
```

`grupos` conta quantos prefixos zero podem ser completados em uma ordem dos
participantes da máscara. Para máscara de soma não zero, o último trecho pode
estar incompleto. A máscara completa soma zero: seus prefixos zero delimitam
uma partição completa. Qualquer partição de soma zero pode ser organizada nessa
forma, concatenando seus componentes. Logo o máximo encontrado é exatamente `k`.

`ultimo` guarda a escolha para reconstruir essa ordem. Cada trecho até um prefixo
zero vira um componente, liquidado entre devedores e credores. O código confere
que a reconstrução produz exatamente `n − k` transferências. Se a referência já
tem essa quantidade, mantém suas rotas, com a prova obtida pela busca exata.

### Complexidade e precisão

- Exato: tempo `O(n × 2^n)`, memória de tabelas `10 × 2^n` bytes.
- Limite fixo de **16 ativos**: 65536 estados incluindo o vazio, 524288 transições
  da recorrência e **640 KiB de tabelas**, além dos objetos auxiliares/planos.
- Tabelas: `BigInt64Array` para somas, `Uint8Array` para quantidade de componentes,
  `Int8Array` para índices. A soma de qualquer subconjunto cabe em 64 bits com
  sinal porque `16 × Number.MAX_SAFE_INTEGER < 2^63`; cada saldo continua seguro
  como `number`. Testes incluem totais que excedem o limite seguro de `number`.
- Heurística: `O(n log n)` de tempo e `O(n)` de memória. Método atual: `O(n)`.
  A entrada toda ainda é validada, inclusive participantes com saldo zero.
- O limite é de trabalho e alocação, não uma promessa de milissegundos. A rotina
  é síncrona; antes de uso visual, medir no iPhone e definir quando recalcular,
  cache por versão ou execução fora da interação imediata, se necessário.
- O custo de reconstruir o histórico na Issue #18 é adicional. Não é transformado
  em linear pelo otimizador e permanece sujeito à revisão de escala daquela etapa.

## Critérios e arredondamento

Prioridade: validar/conservar os saldos; minimizar a quantidade quando houver
busca exata ou melhorar com heurística; preservar a referência em empates;
aplicar a modalidade de apresentação; desempatar de modo estável.
Não otimizamos a soma de diferenças arredondadas entre vários planos mínimos.

O plano matemático sempre conserva os centavos. No modo Leve, o motor da Issue #17
pode recomendar menos ou mais que a transferência exata e informa pendência ou
excedente separadamente. **A prova de mínimo é do plano exato**, não uma prova de
quitação após pagar valores arredondados. A modalidade padrão continua `exato`.
Nenhuma sugestão cria um evento. O registro da Issue #18 ainda exige declaração
e decisão manual; continua rejeitando pagamento acima do saldo transferível,
mesmo quando a apresentação Leve sugere excedente opcional.

## Exemplos e limites da heurística

| Saldos em centavos, na ordem recebida | Atual | Heurística com fallback | Exato |
| --- | --- | --- | --- |
| `[-2000, -3000, 2000, 3000]` | 2 | 2 | 2 |
| `[-2000, -3000, 3000, 2000]` | 3 | 2 | 2 |
| `[-6, -4, 4, 3, 3]` | 4 | 4, sem prova | 3 |
| `[-4, -6, 4, 3, 3]` | 3 | 3, mantém o atual porque ordenar daria 4 | 3 |
| `[-6, -6, -6, 5, 5, 8]` | 5 | 5, sem prova | 5, com prova |

No exemplo Ana −20, Bruno −30, Carla +20, Diego +30, a ordem indicada já permite
duas transferências no motor atual. O ganho 3 → 2 aparece quando os credores
estão em ordem cruzada; não atribuímos melhoria a um caso já resolvido.

## Benchmark e validação

Em PowerShell, dentro de `app/`:

```powershell
node --test tests/otimizacao-transferencias.test.mjs
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
node scripts/benchmark-transferencias.mjs
```

Benchmark executado em **28/11/2026**, Windows, Node 26.13.1, sem os testes/tsc/lint
em paralelo: medianas após três aquecimentos, 25 execuções até 16 ativos e dez
acima disso. Os tempos abaixo incluem validação, geração/conferência dos planos
e congelamento, mas não renderização, SQLite ou reconstrução de histórico.
`atual` na primeira tabela é o critério por ordem do novo módulo, validado contra
o algoritmo existente nos testes e no cenário de integração abaixo.

| Cenário | Atual → auto | Heurística | Atual (ms) | Auto (ms) | Heurística (ms) |
| --- | --- | --- | --- | --- | --- |
| 4 cruzados | 3 → 2 | 2 | 0,019 | 0,037 | 0,014 |
| 5, limite heurístico | 4 → 3 | 4 | 0,014 | 0,043 | 0,020 |
| 16 ativos | 13 → 8 | 8 | 0,018 | 3,349 | 0,029 |
| 100 ativos | 99 → 50 | 50 | 0,159 | 0,152 | 0,145 |
| 1000 ativos | 999 → 500 | 500 | 1,412 | 1,272 | 0,740 |
| 10000 ativos | 9999 → 5000 | 5000 | 6,975 | 7,486 | 8,514 |

No cenário de integração real dos módulos, com quatro participantes, três despesas
e histórico vazio, `sugerirAcertosPendentes` gerou três transferências em mediana
de **0,042 ms**; `sugerirAcertosOtimizados` gerou duas em **0,038 ms**. Medianas de
100 execuções; essa pequena diferença de tempo é sujeita a ruído/JIT/GC e não
demonstra superioridade geral de velocidade. O ganho relevante é a quantidade.
Tempos são observações locais, sem SLA ou medição de consumo total de memória.

Resultados: **215 testes aprovados, 0 falhas**, incluindo 25 novos; TypeScript e
lint concluídos com código zero. O ótimo foi comparado com enumeração independente
de todas as matrizes de pagamentos em 297 casos pequenos. Há cobertura de 16/17
ativos, dez mil participantes, limites seguros, empates, entradas inconsistentes,
pagamentos parciais, ajustes propostos/aceitos, novas despesas e imutabilidade.

A primeira verificação de tipos encontrou `.expo/types/router.d.ts` residual da
`main`, com rotas de abas ausentes nesta branch. Foi regenerado iniciando
`npx.cmd expo start --offline --port 8082` e encerrando o servidor após a geração.
O arquivo é ignorado pelo Git; nenhuma rota/tela/branch foi alterada para corrigir
o cache. Essa geração ao iniciar o servidor é o comportamento documentado pelo
[Expo Router](https://docs.expo.dev/router/reference/typed-routes/).
O aviso preexistente `MODULE_TYPELESS_PACKAGE_JSON` permanece nos testes.

## Integração com a interface das Issues #17 e #18

O otimizador consome o histórico validado e não aplica pagamentos novamente:
usa apenas `saldoPendenteCentavos` da projeção. A etapa de persistência da #18
agora fornece migração SQLite v2, gravação atômica de grupo/histórico e controle
de versão. O resumo do grupo agora conecta esse histórico e oferece os seletores
“Plano atual” e “Menos transferências”, combinados com Exato/Leve. A interface
mostra a contagem de referência e a escolhida quando há redução; não afirma mínimo
global nem expõe detalhes técnicos do algoritmo. O plano atual é o padrão.
A confirmação permanece manual,
sem autenticação ou prova bancária; o limite provisório de perdão é 99 centavos
e estados finais não têm reversão nesta etapa. Contratos e limitações:
[Pagamentos e ajustes](PAGAMENTOS_E_AJUSTES.md).

A tela calcula os dois planos exatos em `useMemo` a partir dos saldos pendentes.
Mostra o seletor somente quando a redução é estritamente positiva, com a
quantidade economizada e o plano atual selecionado por padrão. Se pagamento ou
despesa eliminar a vantagem, volta ao plano atual. O seletor retorna com o
plano atual escolhido quando houver nova vantagem. Exato e Leve reaproveitam
a mesma comparação. O limite de 16 ativos e a heurística continuam os do núcleo.
Trocar modo ou plano e compartilhar não produzem eventos. O texto compartilhado
usa o plano selecionado e seus residuais/excedentes. A aba Acertos mostra a
referência atual exata e informa que há outras sugestões no resumo do grupo.
Teste físico no iPhone, tempo/memória no Hermes, texto ampliado e VoiceOver
continuam pendentes. Não houve alteração do algoritmo nem de outras branches.

Arquivos: `app/src/domain/otimizacao-transferencias.ts`,
`app/tests/otimizacao-transferencias.test.mjs`, `app/scripts/benchmark-transferencias.mjs`
e este documento. Referências atualizadas em `ARQUITETURA.md`, `ACERTO_FLEXIVEL.md`
e `PAGAMENTOS_E_AJUSTES.md`. Sem dependências novas, alterações no SQLite ou merge.
