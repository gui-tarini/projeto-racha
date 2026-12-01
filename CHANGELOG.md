# Changelog do Projeto Racha

Registro das mudanças, com classificação, autoria, data, horário e mensagem do
commit. Horários apresentados em **America/Sao_Paulo (UTC−03:00)**.
Este registro começa pela integração do Acerto Flexível; não representa todo o
histórico anterior do projeto.

## Em revisão — sprint noturna de polimento UX/UI

- **Registro** em 01/12/2026 às 05:58:56 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `feat/sprint-ux-polimento-v1`, a partir de `925a95c`.

| Classe | Commit | Mudança |
| --- | --- | --- |
| `feat` | `b21d2ce` · `feat(ux): melhora estados vazios e orientações (#31)` | Mensagens e ações para vazios reais, identidade, falhas e ausência de resultados. |
| `feat` | `655846b` · `feat(ui): diferencia estados do histórico financeiro (#26)` | Oito tipos de evento com rótulos, ícones e valores em destaque. |
| `feat` | `fee1e6d` · `feat(ux): adiciona filtros combináveis em Acertos (#23)` | Filtros por direção, pessoa e grupo e saldo dos resultados. |
| `feat` | `2970c7b` · `feat(ux): cria visão consolidada de rolês (#29)` | Consulta geral e por grupo na rota já existente. |
| `test` | Incluído nos quatro commits | Novos testes de interface e apresentação, com 348 aprovados no total. |
| `docs` | Fechamento da sprint | Checkpoint, roteiro físico e descrição de PR. |

TypeScript, lint e exportação iOS passaram. O teste físico está pendente.
[Memória e roteiro da sprint](docs/SPRINT_UX_NOTURNA.md).

## Em revisão — identidade visual de grupos e pessoas (#30)

- **Registro** em 30/11/2026 às 21:24:41 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `feat/identidade-visual-grupos`, a partir de `190c78e`.
- **Mensagem proposta** `feat: diferencia visualmente grupos e pessoas`.

| Classe | Mudança |
| --- | --- |
| `feat` | Grupos têm avatares quadrados arredondados com cor pelo ID. Pessoas mantêm os círculos com a inicial do nome. |
| `fix` | Reforça a hierarquia dos cartões e orienta os estados vazios de grupos e rolês para ações existentes. |
| `test` | Cobre contraste, colisões de cor, renomeação, reabertura, consistência entre telas e seleção acessível. |

O contraste mínimo da paleta de grupos é de 9,35:1. A aparência em aparelho,
com texto ampliado e VoiceOver, depende da validação no iPhone.

## Em revisão — foco automático acima do teclado (#36)

- **Registro** em 30/11/2026 às 21:04:57 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `fix/p0-foco-automatico-teclado`, a partir de `a580a59`.
- **Mensagem proposta** `fix: revela o campo focado acima do teclado`.

| Classe | Mudança |
| --- | --- |
| `fix` | Mede a parte visível da rolagem no iOS durante a abertura do teclado e revela o último campo focado apenas quando necessário. |
| `test` | Cobre o primeiro toque no modal, mudanças rápidas de foco, eventos atrasados e medições tardias no `autoFocus`. |
| `docs` | Registra a causa reproduzida, os resultados e os passos para retestar no iPhone. |

320 testes aprovados, zero falhas. TypeScript, lint e exportação iOS passaram.
A confirmação no iPhone está pendente. [Diagnóstico e roteiro do reteste](docs/TECLADO_FORMULARIOS.md#reteste-de-foco-automático).

## Em revisão — teclado nativo e formulários (#36)

- **Registro** em 29/11/2026 às 19:07:56 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `fix/p0-teclado-formularios`, a partir de `fa7de56`.
- **Mensagem proposta** `fix: mantém campos visíveis com o teclado aberto`.

| Classe | Mudança |
| --- | --- |
| `fix` | Ajusta o espaço visível no iOS, rola até o campo focado e mantém as ações alcançáveis durante a digitação. |
| `test` | Cobre geometria, foco, callbacks, rodapé, validação e redimensionamento. |
| `docs` | Registra hipótese e roteiro de teste e capturas no iPhone. |

317 testes aprovados, zero falhas. TypeScript, lint e exportação iOS passaram.
O teste físico permanece pendente. [Diagnóstico e roteiro da Issue #36](docs/TECLADO_FORMULARIOS.md).

## Em revisão — confiabilidade das ações financeiras (#33)

- **Registro** em 29/11/2026 às 18:28:34 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `fix/p0-duplicidade-acertos`, a partir de `1662788`.
- **Mensagem proposta** `fix: protege acertos e despesas contra envios duplicados`.

| Classe | Mudança |
| --- | --- |
| `fix` | Protege a abertura e o envio de acertos e conserva o ID da despesa em nova tentativa. |
| `fix` | Confere o SQLite após erro de escrita e recupera o estado quando o commit ocorreu. |
| `test` | Adiciona 14 testes de toque duplo, concorrência, rollback, resposta perdida e operações distintas. |
| `docs` | Registra o diagnóstico, as evidências e as pendências da Issue #33. |

311 testes aprovados, zero falhas. TypeScript, lint e exportação iOS passaram.
O teste físico permanece pendente. [Relatório da Issue #33](docs/CONFIABILIDADE_ACOES_FINANCEIRAS.md).

## Recebimentos, escolha de usuário no Início e seletor de planos

- **Registro** em 29/11/2026 às 17:28:39 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `feat/integracao-acerto-flexivel`, a partir de `c7268a4`.
- **Autor do commit** Guilherme Tarini.
- **Mensagem do commit** `feat: integra recebimentos e seleção global de participante`.

| Classe | Mudança |
| --- | --- |
| `feat` | Recebimento manual pelo credor com revisão de valor e saldo, autoria própria e histórico compatível com SQLite v2. |
| `feat` | Atalho para preencher o valor exato em “Já recebi”, inclusive no modo Leve. Incluído por Codex em 29/11/2026 às 17:33 (UTC−03:00). |
| `fix` | “Já recebi” usa o teclado de despesas, que posiciona a vírgula automaticamente. Incluído por Codex em 29/11/2026 às 17:35 (UTC−03:00). |
| `feat` | Seleção de participante no Início, compartilhada entre as telas do app. Incluída por Codex em 29/11/2026 às 17:47 (UTC−03:00). |
| `fix` | Prioridade à confirmação ou recusa de uma declaração aberta. A opção de otimização aparece quando economiza transferências. |
| `test` | Dez casos novos de interface e SQLite para os dois fluxos, queda de saldo, recuperação, duplicidade e volta ao plano atual. |
| `docs` | Contrato do evento, evidências do reteste e roteiro no iPhone. |

297 testes aprovados, zero falhas, após incluir a seleção global.
TypeScript, lint e exportação iOS passaram. O reteste físico desta revisão
permanece pendente. [Relatório da auditoria](docs/AUDITORIA_ACERTO_FLEXIVEL.md).

## c7268a4 — auditoria das Issues #17, #18 e #19

- **Registro** em 29/11/2026 às 16:46:17 (UTC−03:00).
- **Autoria** de Codex, assistente de IA, sob solicitação do usuário.
- **Branch** `feat/integracao-acerto-flexivel`, a partir de `6a0dcbf`.
- **Autor registrado no Git** Guilherme Tarini.
- **Data/hora de autoria do commit** em 29/11/2026 às 17:00:22 (UTC−03:00).
- **Mensagem** `fix: corrige pendências identificadas na auditoria dos acertos`.

| Classe | Mudança |
| --- | --- |
| `fix` | Vincula a revisão de perdão ao valor escolhido e distingue saldo zerado de decisão pendente na aba Acertos. |
| `fix` | Restaura o avatar e o selo de acompanhantes no saldo individual. A abertura do banco rejeita versão negativa antes da migração. |
| `perf` | Adia a reconstrução e a formatação das linhas do histórico até sua expansão. |
| `test` | Quatro casos de regressão e medição reproduzível de leitura com 50 despesas e 200 eventos. |
| `docs` | Matriz dos critérios de aceite, verificação da persistência e roteiro físico de validação. |

282 testes aprovados, zero falhas. TypeScript, lint, exportação iOS e benchmark concluídos. Validação física pendente. [Relatório da auditoria](docs/AUDITORIA_ACERTO_FLEXIVEL.md).

## 6a0dcbf — interface financeira das Issues #17, #18 e #19

- **Registro desta entrada:** 29/11/2026 às 16:15:38 (UTC−03:00); horário do registro,
  não de cada edição ou teste.
- **Implementação:** Codex, assistente de IA, sob solicitação do usuário.
- **Branch:** `feat/integracao-acerto-flexivel`, baseada em `cc0db1a`.
- **Autor registrado no Git:** Guilherme Tarini.
- **Data/hora de autoria do commit:** 29/11/2026 às 16:23:10 (UTC−03:00).
- **Mensagem:** `feat: conecta pagamentos e acertos flexíveis à interface`.

| Classe | Mudança | Autoria |
| --- | --- | --- |
| `feat` | Declaração parcial/integral, confirmação/recusa/cancelamento e perdão com aceite na tela existente do grupo | Codex |
| `feat` | Histórico financeiro, estados derivados e comparação de planos atual/simplificado com Exato/Leve | Codex |
| `fix` | Início, Grupos, Acertos e compartilhamento ligados aos saldos pendentes; sessão original identificada explicitamente | Codex |
| `fix` | Publicação conjunta de grupos/históricos e invalidação de rascunhos ao trocar grupo/identidade | Codex |
| `test` | Testes de apresentação e fluxos de componentes com SQLite real, incluindo falhas, retomada e navegação | Codex |
| `docs` | Contratos, roteiro no iPhone, limitações e registro das mudanças | Codex |

Sem novas rotas, dependências, migração, backend, autenticação ou Pix.
Validação final em 29/11/2026: **278 testes aprovados e zero falhas**, incluindo
20 novos de apresentação/componentes com SQLite real, TypeScript e lint aprovados.
Bundle iOS exportado com 1739 módulos. Os testes de componentes substituem APIs
nativas e hooks de renderização para execução no Node; teste físico, foco real
do VoiceOver, teclado e geometria no iPhone permanecem pendentes.
As primeiras verificações apontaram regras de hooks, corrigidas antes da validação
final, sem desabilitar lint. Roteiro e arquivos em `docs/ACERTO_FLEXIVEL.md`.

## cc0db1a — persistência financeira da Issue #18

- **Registro desta entrada:** 29/11/2026 às 15:34:19 (UTC−03:00); horário da
  documentação desta etapa, não de cada edição ou execução de teste.
- **Implementação:** Codex, assistente de IA, sob solicitação do usuário.
- **Branch:** `feat/integracao-acerto-flexivel`, baseada no commit `68acb1e`.
- **Autor registrado no Git:** Guilherme Tarini.
- **Data/hora de autoria do commit:** 29/11/2026 às 15:55:10 (UTC−03:00).
- **Estado:** commit `cc0db1a`, já existente ao iniciar a etapa visual.
- **Mensagem:** `feat: persiste pagamentos e ajustes por grupo`.

| Classe | Mudança | Autoria |
| --- | --- | --- |
| `feat` | Envelope financeiro SQLite v2 com grupo/histórico, migração v1 preservando despesas e parcelas | Codex |
| `feat` | API de consulta e registro de eventos no gestor e contexto, sem componentes visuais | Codex |
| `fix` | Revisão compartilhada, validação de histórico recuperado, rollback, proteção contra escritores antigos e exclusão de grupos com eventos | Codex |
| `test` | Casos com SQLite real para migração, estados, duplicidade, reabertura, duas conexões e falhas de escrita | Codex |
| `docs` | Contrato técnico de persistência, limitações e instruções para conexão futura às telas | Codex |

Validação executada em 29/11/2026: `npm.cmd test` com **258 aprovados e zero
falhas** (25 casos novos de persistência), `npx.cmd tsc --noEmit` e
`npm.cmd run lint` aprovados. Exportação iOS concluída com 1735 módulos.
A checagem inicial de tipos encontrou uma incompatibilidade de assinatura do
adaptador transacional; foi corrigida e a checagem final passou.
Sem teste físico no iPhone; a interface financeira ainda precisa ser conectada.
Detalhes: [Persistência local](docs/PERSISTENCIA_LOCAL.md).

## 68acb1e — integração do Acerto Flexível

- **Registro desta entrada:** 29/11/2026 às 15:12:47 (UTC−03:00).
  Esse horário identifica a documentação da entrega, não o instante de cada edição.
- **Quem fez a integração e este changelog:** Codex, assistente de IA, nesta sessão,
  sob solicitação do usuário. A autoria dos commits de origem está na tabela abaixo.
- **Autor registrado no Git:** Guilherme Tarini.
- **Data/hora de autoria do commit:** 29/11/2026 às 15:17:07 (UTC−03:00).
- **Branch de trabalho:** `feat/integracao-acerto-flexivel`.
- **Base de arquitetura, navegação e visual:** `main`, commit `3bab0a7`.
- **Origem das funcionalidades:** `feat/acerto-flexivel`, commit `5b3b0ec`.
- **Estado:** commit `68acb1e`, já existente ao iniciar a etapa de persistência.
- **Mensagem do commit da integração:**

  ```text
  feat: integra acerto flexível à navegação em abas
  ```

O prefixo `feat:` segue o padrão do repositório e descreve a entrega principal.
Correções, testes e documentação que a acompanham estão classificados abaixo.

### Mudanças classificadas

| Classificação | O que mudou | Autoria desta etapa |
| --- | --- | --- |
| `feat` — funcionalidades | Incorporação do motor Exato/Leve da #17, do núcleo em memória de pagamentos/ajustes da #18 e do otimizador da #19, com seus testes e benchmark | Codex, integrando código dos autores registrados abaixo |
| `feat` — interface | Alternância Exato/Leve, valor exato, residual/excedente e compartilhamento adaptados à rota `(abas)/grupos/[grupoId]/resumo` | Codex, adaptando a interface da origem à main |
| `fix` — conflitos e acessibilidade | Conciliação de `resumo.tsx` e `acao.tsx`; botão preserva ícones, seleção acessível, carregamento e bloqueio | Codex |
| `fix` — consistência financeira | Adaptação aceita histórico e estratégia, usando saldos pendentes antes de otimizar/arredondar; saldos originais preservados e pagamentos considerados uma única vez | Codex |
| `fix` — compartilhamento | Texto informa que compartilhar não registra pagamento, evitando negar a existência de confirmações anteriores | Codex |
| `test` — regressão | Seis testes novos de integração e três do botão, além das suítes importadas da origem | Codex |
| `docs` — documentação | Atualização da arquitetura e das rotas documentadas; registro de decisões, validações e pendências; criação deste changelog | Codex |

As categorias descrevem a preparação da entrega, posteriormente registrada no
commit indicado. Os quatro módulos novos do domínio foram preservados
integralmente da origem. A navegação, os layouts, as demais telas, os tokens,
os assets e a persistência da main foram mantidos.

### Validações da integração

Executadas em 29/11/2026, antes da criação deste changelog. Não há registro do
horário individual de cada comando; não se atribuem horários estimados.

| Comando, dentro de `app/` | Resultado |
| --- | --- |
| `npm.cmd test` | 233 testes aprovados, zero falhas |
| `npx.cmd tsc --noEmit` | Aprovado após regenerar os tipos antigos em `.expo/types/router.d.ts`; a primeira tentativa falhou por cache desatualizado |
| `npx.cmd expo lint` | Aprovado |
| `node scripts/benchmark-transferencias.mjs` | Aprovado; cenário cruzado reduz três transferências para duas |
| `npx.cmd expo export --platform ios --output-dir .expo/integracao-acerto-flexivel` | Bundle iOS gerado |

Esses resultados pertencem à integração de código. A criação deste changelog é
uma alteração documental e não representa nova execução desses comandos.

### Pendências preservadas

- **#17:** revisão visual no iPhone e com VoiceOver.
- **#18:** interface de registro/consulta, estados de quitação, persistência e
  migração SQLite, além das decisões de produto documentadas na origem.
- **#19:** comparação/seleção visual dos planos e medição no iPhone.

O escopo aprovado foi integrar o que já existia e documentar essas pendências.
As Issues #18 e #19 não estão integralmente concluídas.
Detalhes e arquivos da entrega: [Acerto Flexível](docs/ACERTO_FLEXIVEL.md).

## Commits de origem incorporados ao diretório de trabalho

Autoria, mensagem, data e horário abaixo foram lidos diretamente do Git em
`main..feat/acerto-flexivel`. A data é a de autoria (`author date`), com fuso
UTC−03:00; não representa o horário desta integração ou de um merge.
Os nomes foram mantidos como gravados nos commits, sem presumir equivalência
entre identidades. Esses commits já existem na origem; não foram criados nesta
sessão nem adicionados ao histórico da branch de integração.

| Hash | Classe | Autor no Git | Data | Horário (UTC−03:00) | Mensagem do commit |
| --- | --- | --- | --- | --- | --- |
| `47f1b59` | `feat` | Guilherme Tarini | 28/11/2026 | 20:55:03 | feat: adiciona motor de sugestões de acerto flexível |
| `99b3e82` | `feat` | Guilherme | 28/11/2026 | 20:58:01 | feat: arredonda acerto leve ao real mais próximo e explicita excedente |
| `e689e54` | `test` | Guilherme | 28/11/2026 | 20:58:17 | test: cobre arredondamento ao mais próximo, limites e excedentes |
| `54ef49f` | `docs` | Guilherme | 28/11/2026 | 20:58:30 | docs: especifica arredondamento de 50 centavos e excedente sugerido |
| `1436970` | `feat` | Guilherme | 28/11/2026 | 21:02:28 | feat: expõe acertos flexíveis para tela e compartilhamento |
| `bacb135` | `feat` | Guilherme | 28/11/2026 | 21:02:35 | feat: mostra valor sugerido com dívida exata e diferença |
| `f4661d7` | `feat` | Guilherme | 28/11/2026 | 21:02:43 | feat: alterna acertos exatos e leves na tela e no compartilhamento |
| `ef14bcb` | `fix` | Guilherme | 28/11/2026 | 21:02:51 | fix: usa quebras de linha reais no compartilhamento flexível |
| `8af1ee2` | `test` | Guilherme | 28/11/2026 | 21:02:58 | test: cobre integração e mensagem compartilhada do Acerto Flexível |
| `bb03ba1` | `docs` | Guilherme | 28/11/2026 | 21:03:11 | docs: registra integração da tela e testes pendentes |
| `01e2d49` | `fix` | Guilherme Tarini | 28/11/2026 | 21:13:32 | fix: corrige acessibilidade e compartilhamento do acerto flexível |
| `310ec21` | `feat` | Guilherme Tarini | 28/11/2026 | 21:42:40 | feat: adiciona núcleo de pagamentos e ajustes aceitos |
| `5b3b0ec` | `feat` | Guilherme Tarini | 28/11/2026 | 22:25:55 | feat: otimiza sugestões de transferências com busca exata e heurística |

## Convenção para próximas entradas

Registrar a mensagem exata, o hash, a classe (`feat`, `fix`, `test`, `docs` ou
`chore`), o autor e a data/hora com fuso. Enquanto não houver commit, identificar
a entrada como **Não commitado** e a mensagem como **proposta**. Usar o Git como
fonte dos metadados de commits existentes e identificar assistência de IA quando
ela tiver participado da implementação.
