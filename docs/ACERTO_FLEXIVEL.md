# Acerto Flexível — Issue #17

## Objetivo e estado atual
Esta primeira entrega implementa o motor puro de propostas em `app/src/domain/acerto-flexivel.ts` **e a integração à tela Quem paga quem**. **Os valores exatos permanecem inalterados** e este módulo não registra pagamento, quitação, crédito, perdão nem transferência bancária. Os núcleos posteriores de [pagamentos e ajustes (#18)](PAGAMENTOS_E_AJUSTES.md) e [otimização (#19)](OTIMIZACAO_TRANSFERENCIAS.md) estão disponíveis. A etapa de persistência da #18 acrescenta SQLite v2 e API no contexto; conectar pagamentos/saldos pendentes às telas e apresentar planos da #19 continua pendente. O registro da integração abaixo descreve o estado anterior a essa etapa.

## Contrato
```ts
import { sugerirAcertos } from '../app/src/domain/financeiro.ts';
import { sugerirPagamentosFlexiveis } from '../app/src/domain/acerto-flexivel.ts';

const exatas = sugerirAcertos(grupo);
const propostas = sugerirPagamentosFlexiveis(exatas, 'leve');
const semArredondamento = sugerirPagamentosFlexiveis(exatas); // exato é o padrão
```

`sugerirPagamentosFlexiveis(sugestoesExatas, modalidade?: 'exato' | 'leve')` recebe transferências exatas positivas, com IDs de grupo, origem, destino e valor em centavos inteiros seguros. Retorna array imutável com as referências preservadas e, por transferência:

| Campo | Significado |
| --- | --- |
| `valorExatoCentavos` | Dívida real, preservada |
| `valorRecomendadoCentavos` | Proposta arredondada |
| `diferencaPendenteCentavos` | Quanto ainda faltaria se a pessoa pagasse apenas a proposta |
| `excedenteSugeridoCentavos` | Quanto a proposta **excede** a dívida original |
| `modalidade` | Escolha: `exato` ou `leve` |

**Invariante:** `valorRecomendadoCentavos + diferencaPendenteCentavos = valorExatoCentavos + excedenteSugeridoCentavos`. O excedente é apenas informativo: não cria saldo a favor, crédito, pagamento ou dívida nova.

## Modos
- **Exato (padrão):** recomendado = devido; pendência e excedente zero.
- **Leve (real mais próximo):** arredonda ao real inteiro mais próximo, usando somente aritmética em centavos. Com resto de **0 a 49 centavos**, desce. Com resto de **50 a 99 centavos**, sobe, inclusive o empate exato de 50 centavos.
- **Exceção para valores pequenos:** de R$ 0,01 até R$ 0,49, mantém o valor exato para não recomendar zero.
- **Exceção para limite numérico:** se subir ultrapassaria `Number.MAX_SAFE_INTEGER`, mantém o exato em vez de produzir número inseguro.
- Nenhuma proposta altera dados financeiros, nem há tolerância acumulada por grupo. O arredondamento pode produzir valor maior que a dívida, mas **somente como sugestão explícita**, nunca cobrança obrigatória.

| Exato | Recomendado no modo leve | Ainda faltaria | Excedente sugerido |
| --- | --- | --- | --- |
| R$ 33,33 | R$ 33,00 | R$ 0,33 | R$ 0,00 |
| R$ 33,49 | R$ 33,00 | R$ 0,49 | R$ 0,00 |
| R$ 33,50 | R$ 34,00 | R$ 0,00 | R$ 0,50 |
| R$ 33,99 | R$ 34,00 | R$ 0,00 | R$ 0,01 |
| R$ 0,49 | R$ 0,49 | R$ 0,00 | R$ 0,00 |
| R$ 0,50 | R$ 1,00 | R$ 0,00 | R$ 0,50 |
| R$ 1,00 | R$ 1,00 | R$ 0,00 | R$ 0,00 |

## Validações e segurança
- A lista pode estar vazia; outro tipo de entrada é rejeitado. Itens inválidos e buracos em arrays são rejeitados.
- IDs devem ser textos não vazios, com origem diferente de destino.
- Transferências devem ter valor positivo, `number` inteiro seguro; modalidades desconhecidas são rejeitadas.
- Resultados não modificam nem congelam entradas; saída usa `Object.freeze` e é determinística.
- O modo Leve nunca sugere zero ou valor negativo, nem permite overflow.
- Diferenças pendentes e excedentes são informativos. Como o sistema ainda não confirma pagamentos, **não mostrar `excedenteSugeridoCentavos` como dinheiro pago a mais ou crédito registrado**.

### Interface implementada (revisão no iPhone pendente)
A tela `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx` oferece **Exato — com centavos** (padrão) e **Leve — valores arredondados**, usando botões acessíveis com seleção visível. No modo Leve, `LinhaAcertoFlexivel` destaca a sugestão, mostra a dívida exata e a diferença pendente ou excedente sugerido. Exemplos:

- “Sugestão R$ 33 — valor exato R$ 33,33; faltariam R$ 0,33 se pagasse a sugestão.”
- “Sugestão R$ 34 — valor exato R$ 33,99; R$ 0,01 acima do valor devido, apenas se a pessoa concordar.”

O compartilhamento pelo recurso nativo do telefone usa o modo selecionado e explicita pendências e excedentes, sem afirmar quitação. A seleção é estado local da tela; não é salva no SQLite. Os saldos individuais exibidos permanecem exatos, independentemente da escolha.

A seleção dos botões também é informada por `accessibilityState.selected`,
conforme a [documentação de acessibilidade do React Native](https://reactnative.dev/docs/accessibility#accessibilitystate).
As dicas explicam cada modo. A tela reinicia em Exato ao trocar de galera.
O botão de compartilhamento usa o tratamento de ações já existente no projeto:
impede aberturas simultâneas, mostra “Abrindo…” enquanto aguarda o diálogo e
apresenta erros sem anunciar pagamento ou envio confirmado. Cancelar o diálogo
não registra nenhuma operação financeira.

No texto compartilhado, o modo Leve sempre inclui “Exato”, inclusive para dívidas
pequenas, reais inteiros e limites numéricos que ficam sem diferença. Quando
arredonda para cima, informa “excedente sugerido”, “opcional” e “somente se a
pessoa concordar”. Pendência e excedente de transferências diferentes são
mostrados separadamente, sem compensação entre eles.

## Cenário com três pessoas
Uma conta de R$ 100 entre Ana (pagadora), Bruno e Carla continua com consumo de 3334, 3333 e 3333 centavos. Os acertos exatos permanecem de 3333 centavos para cada devedor; o modo leve sugere 3300 para cada um, com pendência hipotética de 33 centavos por devedor. Saldos, despesas, parcelas e persistência não mudam.

## Arquivos alterados
- `app/src/domain/acerto-flexivel.ts`: motor de sugestões com arredondamento ao real mais próximo, pendência e excedente explícitos.
- `app/tests/acerto-flexivel.test.mjs`: exemplos de 49/50 centavos, 33,99, dívidas pequenas, limites, conservação, determinismo, entradas inválidas, invariantes e integração com domínio existente.
- `app/src/features/comanda.ts`: adapta os acertos exatos para a tela e gera texto de compartilhamento conforme a modalidade.
- `app/src/ui/recibo.tsx`: apresenta sugestão, valor exato e diferenças com rótulos acessíveis.
- `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`: alternância Exato/Leve e compartilhamento do modo selecionado.
- `app/src/ui/acao.tsx`: propriedade opcional de seleção acessível no botão reutilizável, usada na alternância Exato/Leve.
- `docs/ACERTO_FLEXIVEL.md`: contrato e comportamento.

## Verificação
Executar em `app/`:
```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
```
A validação antiga de 150 testes se referia à regra anterior de arredondar sempre
para baixo. A auditoria local da regra atual, em **28/11/2026**, com Node 26.13.1,
executou os comandos acima dentro de `app/`:

| Verificação | Resultado real |
| --- | --- |
| `npm.cmd test` | **158 testes aprovados, 0 falhas**, incluindo 31 de acerto flexível; código de saída 0. |
| `npx.cmd tsc --noEmit` | Sem erros; código de saída 0. |
| `npm.cmd run lint` | Sem erros; código de saída 0. |
| `git diff --check` | Sem erros de espaços em branco. |

O aviso preexistente do Node `MODULE_TYPELESS_PACKAGE_JSON` continua nos testes.
Não foram adicionadas dependências nem alterada a configuração de módulos.

### Problemas encontrados e corrigidos na auditoria

- A primeira execução tinha 153 testes: 152 passaram e o teste de compartilhamento
  falhou. Seus padrões monetários estavam escapados em excesso e as verificações
  de quebras de linha procuravam texto literal em vez de novas linhas. Os testes
  foram corrigidos sem remover as verificações de formatação.
- Faltava cobertura de mensagem compartilhada com excedente, dívidas pequenas,
  valores sem diferença, lista sem dívidas e pendência/excedente na mesma conta.
  Foram adicionados cinco testes, incluindo o último arredondamento seguro antes
  de um possível overflow; as propriedades gerais também foram reforçadas.
- A seleção Exato/Leve era visível pela variante dos botões, mas não era exposta
  ao leitor de tela. O estado selecionado agora é informado explicitamente.
- O estilo dos nomes reutilizava `flexBasis: 160` dentro de uma coluna na linha
  flexível, reservando altura para o texto. A dimensão foi mantida somente no
  layout horizontal do acerto exato. A linha flexível preserva quebra de nomes
  e valores; o recomendado ganhou destaque com o token tipográfico já existente.
- Falhas ao abrir `Share.share` não eram tratadas na tela. Foi reutilizado
  `useAcao`, sem criar novo fluxo ou registrar confirmação de compartilhamento.
- O texto de excedente compartilhado não explicitava concordância e o caso sem
  diferença não rotulava o valor exato. Ambos agora são explícitos.

O motor `acerto-flexivel.ts` foi revisado e permaneceu **inalterado**: já cumpre
a regra de real mais próximo, proteção de dívidas positivas e limites seguros.
Não foram modificados saldos, parcelas, modelos, SQLite ou os acertos exatos.

### Validação manual pendente no iPhone

A revisão da interface nesta auditoria foi **estática**; não houve execução da
interface, teste físico no iPhone ou validação com VoiceOver. Os testes de texto
não acionam o diálogo nativo de compartilhamento. Ainda é necessário:

1. Iniciar com `npx.cmd expo start`, abrir o projeto no Expo Go e acessar “Quem
   paga quem”. Conferir Exato como padrão e alternar entre os dois modos.
2. Conferir dívidas de R$ 33,49, R$ 33,50 e R$ 33,99: recomendações de R$ 33,00,
   R$ 34,00 e R$ 34,00, respectivamente. Confirmar dívida exata, pendência ou
   excedente opcional e os saldos originais. Conferir também R$ 0,01, R$ 0,49,
   R$ 0,50 e reais inteiros, sem sugerir zero.
3. Em tela pequena, com nomes longos, valores grandes e texto ampliado, verificar
   que nomes, valores e diferenças permanecem legíveis e que o botão do rodapé
   fica acessível pela rolagem. Conferir a hierarquia visual sem espaços excessivos.
4. Com VoiceOver, conferir qual modo está selecionado e a leitura completa de
   origem/destino, valor sugerido, dívida exata e diferença. A ampliação do texto
   e o foco nativo precisam dessa conferência no aparelho.
5. Usar “Mandar no grupo” nos dois modos. Conferir a mensagem na folha de
   compartilhamento, quebras de linha e excedente opcional. Cancelar e abrir de
   novo, verificando que o botão não fica bloqueado e que nada é registrado como pago.
6. Sair e reabrir a tela, trocar de galera e confirmar o retorno ao modo Exato,
   sem mudança de despesas, parcelas ou saldos.

## Sequência
Após validar a integração visual e automatizada, revisar a Issue #17. As entregas parciais das Issues #18 e #19 estão descritas abaixo. O rateio percentual da branch separada permanece congelado.

## Integração para revisão — 29/11/2026

Preparação exclusiva no diretório de trabalho da `feat/integracao-acerto-flexivel`,
baseada na `main` em `3bab0a7`, incorporando entregas de `feat/acerto-flexivel`
em `5b3b0ec`. Sem executar merge, commit ou push e sem mover essas referências.
O escopo confirmado para esta integração é preservar o que já existe na origem
e documentar suas pendências, sem concluir a interface/persistência da #18.

### Conciliação dos conflitos e preservação da main

- A antiga `app/src/app/grupos/[grupoId]/resumo.tsx` da origem não foi recriada.
  A funcionalidade foi adaptada à rota existente em `(abas)`. Layouts, demais
  telas, links, abas e a preferência "quem é você" permanecem na base da `main`.
- `Botao` reúne `icone?: ReactNode` da `main` com `selecionado?: boolean` da
  origem. Os estados `disabled`, `busy` e `selected` coexistem; carregar continua
  substituindo o ícone. A seleção visível usa as variantes existentes da marca.
- `LinhaAcertoFlexivel` usa os tokens, recibos e tipografia existentes. As cores
  antigas verde/vermelho de saldo presentes na origem não foram restauradas:
  a decisão atual da `main` usa tinta neutra com situação escrita.
- O motor financeiro original, as cotas de acompanhantes, a persistência e as
  dependências permanecem intactos. Nenhuma funcionalidade da origem foi retirada;
  a resolução combina sua apresentação com a estrutura atual da `main`.

### Saldo original e saldo pendente

`contaDaGalera` e `contaDoRole` continuam descrevendo as despesas originais.
Não se deve usar seus acertos como pendência após confirmar pagamentos. A origem
ainda ligava `acertosFlexiveisDaGalera` diretamente a `sugerirAcertos(grupo)`.
A adaptação agora aceita um `HistoricoAcertos` e uma estratégia opcional, usando
a projeção pendente da #18, depois o plano da #19 e só então o arredondamento da
#17. A estratégia padrão `atual` preserva a ordem e as rotas das sugestões
existentes; `auto` disponibiliza a otimização para quem a solicitar.

Exemplo testado: dívida original de 3333, declaração de 2000 mantém 3333;
confirmação deixa 1333, sem mudar a base original. Consultar ou alternar modos
repetidamente não reaplica a baixa. Perdão proposto/recusado não reduz saldo;
somente o aceite reduz. Novas despesas podem inverter a direção da pendência.
Histórico inválido ou de outro grupo é rejeitado, sem ignorá-lo silenciosamente.

Na tela, os modos Exato e Leve e a mensagem compartilhada usam a mesma lista de
propostas. O texto informa que **compartilhar não registra** pagamentos; dizer
que "nenhum pagamento foi registrado" seria incorreto ao receber um histórico
com confirmações anteriores. Os saldos das despesas continuam exatos.

### Entregas e pendências preservadas

| Issue | Incorporado | Continua pendente |
| --- | --- | --- |
| #17 | Motor, modos Exato/Leve, diferenças/excedentes, acessibilidade e compartilhamento | Revisão visual e VoiceOver no iPhone |
| #18 | Eventos, pagamentos parciais, confirmação/recusa/cancelamento, ajustes aceitos e projeção em memória | UI de registro/consulta e estados de quitação; migração/persistência SQLite; decisões de produto já listadas em PAGAMENTOS_E_AJUSTES.md |
| #19 | Busca exata limitada, heurística, fallback, conexão com pendências/arredondamento, testes e benchmark | Comparação e seleção visual de planos, medição no iPhone |

A tela atual não recebe histórico persistido e usa histórico vazio. Por isso
seus saldos originais e pendentes coincidem. O otimizador continua optativo na
API, sem busca combinatória automática a cada renderização da tela.
Não considerar as Issues #18 e #19 integralmente concluídas por esta integração.

### Reprodução das validações

Dentro de `app/`, executar `npm.cmd test`, `npx.cmd tsc --noEmit`,
`npx.cmd expo lint` e `node scripts/benchmark-transferencias.mjs`.
Se os tipos acusarem rotas antigas, iniciar `npx.cmd expo start --offline`
para regenerar `.expo/types/router.d.ts`, encerrar o servidor e repetir o
TypeScript. O arquivo é gerado/ignorado e não deve ser versionado. Esse foi o
motivo da primeira falha de tipos nesta integração; não se alteraram rotas
nem se desativou a checagem para contorná-la.

Para revisar a interface, iniciar `npx.cmd expo start`, abrir no iPhone e acessar
Grupos → grupo com despesas → resumo. Alternar Exato/Leve, conferir exato,
residual/excedente e compartilhar nos dois modos. Com VoiceOver, verificar
seleção anunciada; conferir também botões com ícones, texto ampliado e retorno
pelas abas. Não houve teste físico nem validação de VoiceOver nesta integração.

### Resultado executado nesta integração

Windows, Node v26.13.1, dependências existentes, em 29/11/2026:

| Verificação | Resultado |
| --- | --- |
| `npm.cmd test` | 233 testes aprovados, 0 falhas; inclui SQLite real, núcleos importados, 6 testes novos de integração e 3 do botão |
| `npx.cmd tsc --noEmit` | Aprovado após regenerar os tipos de rotas; a primeira tentativa falhou por cache antigo |
| `npx.cmd expo lint` | Aprovado |
| `node scripts/benchmark-transferencias.mjs` | Aprovado; caso cruzado reduz 3 transferências para 2; busca limitada a 16 ativos e heurística nos casos maiores |
| `npx.cmd expo start --offline --port 8091` | Metro iniciou usando `src/app`; tipos regenerados; servidor encerrado após verificação |
| `npx.cmd expo export --platform ios --output-dir .expo/integracao-acerto-flexivel` | Bundle iOS gerado; 1734 módulos; saída local ignorada pelo Git |
| `git diff --check` e busca de marcadores de conflito | Sem erros de whitespace nem marcadores |
| Conferência das referências e preservação | Branches sem novos commits; índice vazio; nenhuma operação de merge aberta; demais rotas/layouts, tokens, assets e persistência iguais à main; quatro módulos novos do domínio idênticos à origem |

Avisos `MODULE_TYPELESS_PACKAGE_JSON` nos testes/benchmark e `NO_COLOR` no
Metro não impediram a execução. Não se alteraram dependências ou configuração
para removê-los. O bundle valida empacotamento, não funcionamento físico no iPhone.

### Relação completa dos arquivos para revisão

Modificados:

- `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`
- `app/src/features/comanda.ts`
- `app/src/ui/acao.tsx`
- `app/src/ui/recibo.tsx`
- `docs/ARQUITETURA.md`

Adicionados ao diretório de trabalho (ainda não incluídos no índice):

- `CHANGELOG.md`
- `app/src/domain/acerto-flexivel.ts`
- `app/src/domain/acertos.ts`
- `app/src/domain/modelos-acertos.ts`
- `app/src/domain/otimizacao-transferencias.ts`
- `app/tests/acerto-flexivel.test.mjs`
- `app/tests/acertos.test.mjs`
- `app/tests/otimizacao-transferencias.test.mjs`
- `app/tests/integracao-acerto-flexivel.test.mjs`
- `app/tests/botao.test.mjs`
- `app/scripts/benchmark-transferencias.mjs`
- `docs/ACERTO_FLEXIVEL.md`
- `docs/PAGAMENTOS_E_AJUSTES.md`
- `docs/OTIMIZACAO_TRANSFERENCIAS.md`
