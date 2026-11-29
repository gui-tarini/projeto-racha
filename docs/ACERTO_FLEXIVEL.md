# Acerto Flexível — Issues #17, #18 e #19

A auditoria de 29/11/2026 verificou a integração contra a `main`, corrigiu falhas de revisão, apresentação e abertura do banco e registrou os critérios pendentes de teste no iPhone. [Matriz de aceite, evidências e roteiro no aparelho](AUDITORIA_ACERTO_FLEXIVEL.md).

## Objetivo e estado atual
O motor puro em `app/src/domain/acerto-flexivel.ts` mantém as sugestões Exato/Leve sem modificar dívidas. A interface agora conecta o histórico SQLite v2 da [Issue #18](PAGAMENTOS_E_AJUSTES.md) a declarações, confirmações, ajustes e estados, e permite comparar os planos da [Issue #19](OTIMIZACAO_TRANSFERENCIAS.md). **Arredondar, otimizar e compartilhar continuam sem registrar pagamentos ou perdão.** A validação física no iPhone permanece pendente. Os registros históricos abaixo descrevem as etapas anteriores; o estado atual está na seção “Interface financeira integrada”.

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

## Interface financeira integrada — 29/11/2026

Base desta etapa: commit `cc0db1a`, na `feat/integracao-acerto-flexivel`.
Sem novas rotas, dependências, migrações, backend, autenticação ou Pix.
Criação de grupos/sessões, despesas, cotas de acompanhantes, presença, histórico
de sessões e a identificação local foram preservados.

### Onde ficam as ações

O resumo existente em `(abas)/grupos/[grupoId]/resumo` concentra as ações. O
cabeçalho indica quem você representa e dá acesso à mesma seleção “Quem é
você?” da tela Início. O nome selecionado vale em cada grupo em que corresponde
a uma única pessoa cadastrada.
Sem escolha, os valores e o histórico continuam consultáveis, mas ações com
autoria não são oferecidas. A escolha local não autentica ninguém.

- **Já paguei:** aparece nas sugestões em que você é devedor. Abre valor editável,
  saldo original nas despesas, saldo pendente no grupo e limite transferível.
  “Revisar pagamento” não grava; “Confirmar declaração” grava como aguardando
  confirmação. Não exige documento ou comprovante.
- **Já recebi:** o credor pode informar o valor diretamente na transferência.
  A revisão mostra os envolvidos e o saldo antes e depois. O saldo muda após
  salvar com sucesso. Se houver uma declaração pendente entre os dois, ela
  aparece acima das transferências para o credor confirmar ou recusar. O devedor
  pode cancelar sua declaração enquanto estiver pendente.
- **Pequena diferença:** o devedor pode propor perdão do residual elegível de
  até 99 centavos. A revisão mostra o valor original e os pagamentos enviados
  confirmados. Somente o credor aceita ou recusa; aceite aparece como perdão,
  nunca como dinheiro recebido.
- **Histórico financeiro:** comanda expansível do grupo, com cada declaração e
  decisão, participantes, valor, autor declarado, motivo e data/hora no fuso do
  aparelho. Permanece consultável depois de quitar.

Falha de escrita mantém o formulário/revisão, os IDs e o saldo anterior. A tentativa
seguinte usa os mesmos IDs. Toque duplo é bloqueado pelo mecanismo existente.
Trocar grupo ou identidade reinicia formulários, Exato e Plano atual; callbacks
anteriores são invalidados. Decisões finais não têm desfazer nesta versão, e a
revisão informa isso. Conta alterada enquanto há declaração pendente pode impedir
sua confirmação; o erro é mostrado, sem baixa indevida, mantendo recusa/cancelamento.

### Valores, planos e estados

Exato mostra centavos; Leve arredonda ao real mais próximo com exato consultável,
residual ou excedente explícito. Excedente é opcional e exige concordância entre
os envolvidos. Quando a recomendação supera o exato, o formulário começa pelo
exato: não cria pagamento acima da dívida nem crédito por arredondamento.
É possível editar até o saldo transferível validado pelo domínio, inclusive para
pagamento parcial. As rotas de sugestões não são dívidas bilaterais permanentes.

“Plano atual” é a referência e o padrão. Quando o otimizador produz menos
transferências, o seletor mostra a opção e quantas serão economizadas. Se a
vantagem desaparecer após uma atualização, a tela volta ao plano atual e
recolhe o seletor. Exato e Leve usam o mesmo plano exato como base. O
compartilhamento respeita a escolha e explicita diferenças de arredondamento.

Estados do grupo e de cada pessoa são derivados dos saldos e operações:

| Condição | Estado |
| --- | --- |
| Há saldo, sem efetivação ou declaração/proposta pendente | Pendente |
| Há saldo e declaração/proposta pendente, ainda sem efetivação relevante | Aguardando confirmação |
| Há saldo e pagamentos confirmados ou ajustes aceitos no histórico relevante | Parcialmente pago |
| Saldo zerado, sem ajuste aceito relevante | Quitado |
| Saldo zerado, com ajuste aceito relevante | Quitado com ajuste |

“Parcialmente pago” descreve o grupo/histórico acumulado, não uma despesa ou
transferência bilateral fixa. Novas despesas podem reabrir a pendência ou inverter
o lado. Declarações ainda não decididas continuam visíveis mesmo se outro acerto
zerar o saldo: não são contabilizadas outra vez nem apagadas por isso.

### Consistência e preservação da navegação

O contexto publica grupos e históricos no mesmo snapshot após salvar. Início,
Grupos, Acertos e resumo usam o saldo pendente; contas de grupos diferentes
continuam separadas. A aba Acertos conserva o filtro pessoal e acrescenta acesso
aos registros de grupos com operações, inclusive quitados. Sua lista “Com quem”
explica que usa o plano atual exato; outras sugestões ficam no resumo do grupo.

**Sessão:** os saldos desse recorte continuam mostrando as despesas originais,
pois pagamentos são registrados por grupo. A tela e o leitor de tela identificam
isso expressamente e oferecem acesso ao saldo pendente do grupo. Compartilhar a
sessão mantém o retrato original identificado e acrescenta a pendência atual.
Distribuir pagamentos entre sessões exigiria uma regra nova e não foi presumido.
O total da comanda aberta continua sendo gasto total, não saldo pendente.

### Roteiro manual no iPhone

Dentro de `app/`, iniciar `npx.cmd expo start` e abrir no Expo Go.

1. Usar um grupo com dívida exata de R$ 33,33. No resumo, escolher o devedor em
   “Quem é você?”. Conferir Exato/Leve e a diferença de R$ 0,33.
2. Tocar “Já paguei”, informar R$ 20,00 e revisar. Voltar não deve gravar nada.
   Confirmar declaração deve mostrar “Aguardando confirmação”, ainda com R$ 33,33.
3. Trocar para o recebedor pelo seletor existente, retornar e tocar “Já recebi”.
   Confirmar manualmente: o saldo deve cair para R$ 13,33 nas abas e no resumo.
4. Fechar/reabrir o app e consultar o histórico. Conferir valor, estado, nomes,
   autoria declarada e data/hora; verificar também escolha local do participante.
5. Em uma dívida equivalente, declarar e confirmar R$ 33,00. Propor os R$ 0,33
   restantes como perdão; só o aceite do credor deve produzir “Quitado com ajuste”.
6. Testar recusa, cancelamento e recusa de perdão em operações novas. Não devem
   reduzir saldos; declarações finais não devem oferecer confirmação novamente.
7. Comparar os planos num grupo com múltiplos credores/devedores. Alternar Exato/
   Leve, compartilhar e conferir centavos, diferenças e contagem de transferências.
8. Criar nova despesa após pagamento e conferir atualização das abas; a sessão
   deve identificar seu saldo original e levar ao saldo pendente do grupo.
9. Com VoiceOver, verificar campo, botões, seleção dos modos/planos, avisos e
   expansão do histórico. Testar texto ampliado, teclado, movimento reduzido,
   nomes longos, voltar, troca de grupo/identidade e encerramento de sessão.

Este roteiro ainda não foi executado em iPhone nesta etapa.

### Arquivos da etapa visual

Telas modificadas, sem alterar seus caminhos:

- `app/src/app/(abas)/index.tsx`
- `app/src/app/(abas)/grupos/index.tsx`
- `app/src/app/(abas)/acertos.tsx`
- `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`
- `app/src/app/(abas)/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx`

Criados:

- `app/src/components/pagamento-acerto.tsx`
- `app/src/components/decisao-acerto.tsx`
- `app/src/components/historico-acertos.tsx`
- `app/src/features/acertos-apresentacao.ts`
- `app/tests/acertos-apresentacao.test.mjs`
- `app/tests/acertos-telas.test.mjs`
- `app/tests/fixtures/componentes.mjs`

Outros modificados:

- `app/src/features/grupos-contexto.tsx` e `gestor-grupos.ts`: snapshot de históricos junto com grupos.
- `app/src/features/comanda.ts`, `painel.ts` e `quem-sou.ts`: leitura pendente e compartilhamento.
- `app/src/domain/acertos.ts`: limite transferível extraído da validação existente para uso compartilhado com o formulário, sem mudar a política financeira.
- `app/src/domain/modelos-acertos.ts`: tipo de mapa de históricos por grupo, sem alterar o formato persistido.
- `app/src/ui/recibo.tsx`: excedente depende de concordância explícita na apresentação.
- `app/tests/acerto-flexivel.test.mjs`: mensagem agora identifica “gasto total”.
- `docs/ARQUITETURA.md`, `PAGAMENTOS_E_AJUSTES.md`, `PERSISTENCIA_LOCAL.md`, `OTIMIZACAO_TRANSFERENCIAS.md`, este documento e `CHANGELOG.md`.

### Validação automatizada da etapa visual

Os testes de apresentação verificam estados, limites, permissões, origem dos
saldos, histórico, grupos separados e compartilhamento. Os testes de componentes
executam o código e os handlers reais das telas, ligados ao gestor e SQLite real.
`fixtures/componentes.mjs` substitui APIs nativas, navegação e os hooks de
renderização para a execução no Node: não é um simulador nativo nem o reconciliador
React, e não valida geometria, foco real do VoiceOver, teclado ou animações no iOS.
Os testes anteriores de domínio, persistência, migração e acessibilidade do botão
continuam na suíte completa.

As primeiras verificações identificaram regras de hooks no resumo; foram corrigidas
sem desabilitar lint ou checagem de tipos. O formulário é reiniciado por chave
ao trocar grupo/identidade, em vez de atualizar refs ou estado durante renderização.
Validação final em 29/11/2026, Windows, Node v26.13.1, dentro de `app/`:

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | **278 testes aprovados, zero falhas**; 20 novos (8 de apresentação e 12 de componentes/fluxos) |
| `npx.cmd tsc --noEmit` | Aprovado |
| `npm.cmd run lint` | Aprovado, sem desabilitar regras |
| `npx.cmd expo export --platform ios --output-dir .expo/validacao-acertos-interface` | Bundle iOS gerado, 1739 módulos; saída ignorada pelo Git |
| `git diff --check` | Aprovado |

Conferência de escopo: HEAD permanece em `cc0db1a`, `main` em `3bab0a7` e
`feat/acerto-flexivel` em `5b3b0ec`; índice vazio e nenhuma operação de merge.
Nenhuma rota foi criada. Layouts, criação de grupo/sessão, despesas, encerramento,
seletor de identidade, banco v2, dependências, tokens/assets, botão com ícones e
seleção acessível e algoritmos das Issues #17/#19 permaneceram preservados.

Avisos existentes `MODULE_TYPELESS_PACKAGE_JSON` nos testes e `NO_COLOR` no Metro
não impediram execução. Empacotamento iOS não substitui o roteiro físico acima:
layout, foco do VoiceOver, teclado, animações e desempenho no dispositivo ainda
precisam dessa revisão. Não houve commit, push, merge ou fechamento de Issues.
