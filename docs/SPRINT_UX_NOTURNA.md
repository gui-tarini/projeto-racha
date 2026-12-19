# Racha · Sprint noturna de polimento UX/UI

- Origem `feat/identidade-visual-grupos` em `925a95c246cc0158e8118b7d2c5e2c9440e56299`.
- Trabalho em `feat/sprint-ux-polimento-v1`, iniciada no mesmo commit.
- `main` e `origin/main` em `190c78e75746e3b8691fb14899231628748f691e` após `git fetch origin`. A origem tem um commit a mais que a main, com a identidade da #30. Ambas já incluem o saldo líquido da #27 e o foco da #36.
- Última validação de código: estabilização de #29 e #23, registrada abaixo.
- Último checkpoint em 02/12/2026 às 09:56:00 (America/Sao_Paulo).

O objetivo é dar próximos passos úteis nos estados vazios, esclarecer o histórico financeiro e facilitar a consulta a acertos e rolês com os dados já existentes.

| Issue | Estado | Próxima verificação |
| --- | --- | --- |
| #31 · Estados vazios | TESTADA | Sete cenários novos. Conferir leitura e ações no iPhone. |
| #26 · Histórico financeiro | TESTADA | Oito eventos, ícones, textos e valores. Restam escala de cinza e VoiceOver no iPhone. |
| #23 · Filtros de Acertos | TESTADA | Seletores compactos em modal. Conferir fonte ampliada e foco com VoiceOver no iPhone. |
| #29 · Visão de rolês | TESTADA | Mudanças de grupo na mesma tela cobertas. Conferir retorno e teclado no iPhone. |
| #30 · Identidade de grupos | TESTADA | Entregue na origem. Preservar a cor por ID e a diferença entre formas. |
| #34 · Acessibilidade | PENDENTE DE VALIDAÇÃO MANUAL | Contraste, rótulos, seleção e toques conferidos por código. VoiceOver e fonte ampliada ficam para o iPhone. |
| #36 · Teclado | PENDENTE DE VALIDAÇÃO MANUAL | Preservar a implementação e repetir os testes automatizados existentes. |

## #31 · Início da etapa

- A origem já tem orientações simples em Grupos, no detalhe da galera e no histórico. O saldo líquido global e o acesso aos registros após quitação existem em Acertos.
- Verificar se Acertos mostra resumo zerado quando a identidade só está ligada a grupos sem despesas. Distinguir carregamento da identidade de erro do banco e separar busca sem resultado de histórico vazio.
- Arquivos previstos em `app/src/app/`, um componente de apresentação para os estados e testes de tela. Reutilizar os destinos existentes.
- Verificações previstas em `app/`: testes específicos, `npm.cmd test`, `npx.cmd tsc --noEmit` e `npm.cmd run lint`.

### #31 · Implementação

- Um vínculo válido em grupo sem gastos podia deixar todas as despesas fora da soma. O teste cobre esse cenário e o resumo agora exige ao menos um grupo com despesas incluído.
- Acertos distingue ausência de grupos, de despesas e de identidade, carregamento de identidade, saldo zerado com decisão aguardando e grupos omitidos. Mantém o acesso aos registros.
- Início, Grupos, detalhe, comanda e Histórico usam `ui/estado-vazio.tsx`. O Histórico distingue lista vazia de busca sem correspondência e permite limpar o termo. As ações usam rotas existentes.
- Código em seis telas, `ui/estado-vazio.tsx` e `tests/estados-vazios.test.mjs`.
- `node --test tests/estados-vazios.test.mjs tests/avatar-grupo.test.mjs`: 13 passaram. `npm.cmd test`: 337 passaram, 0 falhas, incluindo quitação, declaração pendente com saldo zero e foco em Histórico. `npx.cmd tsc --noEmit` e `npm.cmd run lint`: passaram.
- Publicado como `b21d2ce509151fabd4a4a43e9672bb1dde4b954a`, confirmado com `git ls-remote`.

## #26 · Início da etapa

- O histórico já lista eventos em ordem inversa de gravação e preserva motivo, data, valor e autoria. A mesma lista hoje aplica o mesmo tratamento visual a todos os eventos.
- Alterar `components/historico-acertos.tsx`, `features/acertos-apresentacao.ts` e `ui/icone.tsx`. Manter os rótulos de feedback imediato e a ordenação.
- Validar os oito tipos numa lista mista com pagamento parcial, confirmação, recusa, cancelamento, recibo manual e perdões. Repetir suíte completa, TypeScript e lint.

### #26 · Implementação

- A projeção mantém o tipo original para escolher rótulo, ícone e tom. Cada linha tem estado por escrito, valor próprio, partes, data e autoria. Perdão aceito explicita o abatimento da dívida.
- Reutilizados símbolos do Expo e cores de texto e fundo já validadas no design system. O rótulo da linha lê seus dados uma vez. O ícone acompanha o texto visual e fica oculto do leitor de tela.
- Em `app/tests/historico-acertos.test.mjs`, uma trilha de 11 eventos cobre todos os tipos e a quitação. Outro cenário cobre valor e nome longos, e a expansão do histórico.
- Na primeira validação, 39 testes específicos, tipos e lint passaram. A suíte completa encontrou uma regressão de texto no recebimento direto. Restaurado o rótulo explícito “Recebimento registrado pelo credor”, com indicação separada de registro manual.
- Reteste: `node --test tests/historico-acertos.test.mjs tests/acertos-telas.test.mjs` teve 39 aprovações. `npm.cmd test` teve 339 aprovações e 0 falhas. Tipos e lint passaram. O teste visual de fonte ampliada e escala de cinza depende do iPhone.
- Publicado como `655846b1586396b73b31b1b3614e1dccf075932c`, confirmado com `git ls-remote`.

## #23 · Início da etapa

- A aba Acertos já lê sugestões em valores exatos e exibe o resumo global e os registros separados. A projeção ainda precisa do ID da contraparte.
- Previstos `features/quem-sou.ts`, módulo de filtros, controles de seleção, `app/(abas)/acertos.tsx` e testes. O subtotal usa as mesmas somas em centavos e a mesma projeção visual do saldo líquido da #27.
- Testar interseção, homônimos, grupos com nomes iguais, identidade ausente, grupo encerrado para a pessoa após confirmação, retorno ao padrão e histórico à parte.

### #23 · Implementação

- Os filtros de direção, pessoa e grupo funcionam por interseção. Para pessoa, cada opção identifica o cadastro e o grupo. Nomes de grupo repetidos ganham numeração na consulta e os avatares continuam ligados ao ID.
- As opções incluem participantes envolvidos em despesas de grupos com identidade válida, inclusive depois de quitar. Um vínculo que deixa de existir sai das opções e da seleção. Grupos sem identidade permanecem fora dos resultados globais e filtrados.
- O subtotal usa a mesma projeção e formatação da #27. A seção de registros continua abaixo, independente dos filtros. A seleção usa rótulos, estados acessíveis e destaque com contorno.
- Arquivos em `features/quem-sou.ts`, `features/filtros-acertos.ts`, `features/rotulos-grupos.ts`, aba Acertos, `components/filtro-opcoes.tsx`, `ui/segmentado.tsx` e `tests/filtros-acertos.test.mjs`.
- Os dois cenários de tela falharam inicialmente na busca pelo cabeçalho expansível no fixture. O teste agora identifica o estado expandido e normaliza o texto. Os controles também usam atualização funcional para ações feitas em sequência.
- Reteste `node --test tests/filtros-acertos.test.mjs tests/quem-sou.test.mjs tests/estados-vazios.test.mjs`: 17 aprovações. `npm.cmd test`: 343 aprovações, 0 falhas. Tipos e lint passaram.
- Publicado como `fee1e6dab684762ee2a0d2d3056518de6da04cd4`, confirmado com `git ls-remote`.

## #29 · Início da etapa

- As três etapas obrigatórias estão testadas e publicadas. A rota existente `/grupos/historico` já projeta rolês fechados, agrupa por mês e busca por rolê, grupo ou pessoa. O acesso geral aparece só quando há um encerrado.
- Estender a mesma rota, com entrada “Ver todos os rolês” em Grupos e acesso por grupo inicialmente em Encerrados. Usar as projeções de `features/roles.ts`, o avatar da #30, `Segmentado` e `FiltroOpcoes`.
- Testar somente abertos, somente encerrados, busca, filtro por IDs, datas, valor ausente e estado ao voltar. Repetir a regressão do teclado de busca.

### #29 · Implementação

- A consulta geral usa a rota preexistente; o link de Grupos aparece mesmo com zero encerrados. A abertura com `grupoId` inicia nos encerrados daquele grupo.
- A lista combina busca, grupo e estado. Mostra grupo com avatar, status escrito e data de início ou encerramento. Um rolê sem despesas indica a ausência no lugar do valor. Data ausente tem a indicação própria.
- Arquivos da lista e do layout de Grupos, Histórico, `features/roles.ts`, `tests/roles-consolidados.test.mjs` e referência de rotas na arquitetura. Busca mantém o mesmo `Campo`, com a lógica da #36.
- `node --test tests/roles-consolidados.test.mjs tests/roles.test.mjs tests/estados-vazios.test.mjs tests/teclado-formulario.test.mjs`: 26 passaram. `npm.cmd test`: 348 passaram, 0 falhas. `npx.cmd tsc --noEmit` e `npm.cmd run lint`: passaram.
- Publicado como `2970c7bffc374aed094df6dd3162fc20ff3e39e0`, confirmado com `git ls-remote`.

## Revisão final

- `npx.cmd expo export --platform ios --output-dir .expo/validacao-sprint-ux` concluiu a exportação com 1.747 módulos. As verificações finais da #29 correspondem ao código entregue.
- A comparação com `925a95c` confirmou que domínio, dados, teclado, controles de pagamento, dependências e tokens dos avatares ficaram intactos. O Node e o Metro emitiram avisos de configuração que não impediram os comandos.
- Durante a sprint, `origin/main` avançou para `bc41f0c` com o PR #47. O conteúdo desse commit coincide com `925a95c`. A base de revisão continua `feat/identidade-visual-grupos`.
- Prévia estática local em `app/.expo/previa-sprint-ux/comparacao.png`, gerada com os componentes das duas revisões e dados fictícios. O fluxo completo do app web requer dados locais nativos. A prévia cobre Acertos e histórico financeiro. Comportamento nativo, VoiceOver e layout com fonte ampliada ainda precisam de ensaio físico.

### Validação no iPhone

1. Na branch da sprint, execute `npx.cmd expo start --go` em `app/` e abra no Expo Go. Use dados fictícios. Na instalação limpa, confira as ações em Início, Grupos e Acertos. Depois crie dois grupos, incluindo participantes homônimos.
2. Registre despesas nos dois grupos e vincule sua identidade só em um deles. Confira o escopo do saldo. Em **Acertos**, combine **A receber**, pessoa e grupo. Troque para um grupo incompatível, limpe os filtros e confira o subtotal e o saldo global.
3. Confirme um pagamento parcial e depois quite o restante. Verifique o histórico após a quitação, os rótulos de declaração e confirmação e a informação de abatimento para perdões aceitos. Repita com VoiceOver, texto ampliado e escala de cinza.
4. Em **Grupos → Ver todos os rolês**, filtre abertos e encerrados, busque uma pessoa, abra a comanda e volte. Confirme que busca e seleção se mantêm. Abra o histórico partindo do detalhe de um grupo e confira o recorte inicial.
5. Com o teclado aberto na busca, confirme que o campo fica visível. Reaplique o roteiro físico da #36 em uma lista longa e numa renomeação. Registre modelo, versão do iOS, Expo Go, rota e evidência com dados fictícios.

### Descrição de PR

**Título** · Polimento de estados vazios, histórico, Acertos e rolês

**Base** · `feat/identidade-visual-grupos`

**Origem** · `feat/sprint-ux-polimento-v1`

- #31 · Separa tela vazia, carregamento, erro, ausência de identidade e saldo zerado com pendências; cada situação aponta a um caminho existente.
- #26 · Dá rótulo, ícone e hierarquia aos oito eventos de acerto, com valores, datas, autoria e histórico disponível após a quitação.
- #23 · Combina direção, contraparte e grupo com IDs locais. Apresenta subtotal filtrado e mantém o resumo global e o acesso aos registros.
- #29 · Reutiliza Histórico para consultar todos os rolês e preserva a entrada pelos encerrados de um grupo.
- Validação automatizada · 348 testes, TypeScript, lint, exportação iOS e comparação das áreas protegidas.
- Validação a registrar no PR · iPhone com VoiceOver, fonte ampliada e retorno à consulta após abrir um rolê.

Referências conferidas na abertura: `AGENTS.md`, `app/AGENTS.md`, arquitetura, changelog, handoff visual, PDF da marca v1.0 (SHA-256 iniciado em `b5c3093f`), Issues #23, #26, #29, #30, #31, #34, #36 e referência do Expo SDK 58.

## Estabilização · 02/12/2026

O trabalho começou em `21d01b9`, com a branch local limpa e sincronizada. Na comparação com a `main` publicada (`bc41f0c`), os cinco commits da sprint partem de `925a95c`; o único commit exclusivo da `main` é o merge da identidade visual, com a mesma árvore de `925a95c`.

### #29 · Parâmetros em tela montada

- Os inicializadores de `useState` só eram aplicados na montagem. Quando o Expo Router atualizava `grupoId` sem desmontar a tela, o título mudava, mas o grupo filtrado, a visão e a busca podiam permanecer no contexto anterior.
- Em `app/src/app/(abas)/grupos/historico.tsx`, a rota passa a identificar o conteúdo pela origem. Uma mudança de grupo refaz o estado inicial em Encerrados, e a consulta geral abre em Todos. A busca é limpa ao trocar de contexto. Com a mesma origem, os filtros manuais e a busca permanecem ao renderizar ou voltar de uma comanda.
- Em `app/tests/roles-consolidados.test.mjs`, o teste de troca Faculdade → Amigos → consulta geral falhou antes da correção. Depois, `node --test tests/roles-consolidados.test.mjs tests/teclado-formulario.test.mjs` passou com 16 testes, 0 falhas. O retorno e o foco ainda devem ser conferidos no iPhone.
- Commit `ff87870` · `fix(ux): sincroniza o histórico com o grupo de entrada (#29)`.

### #23 · Seletores compactos em Acertos

- As listas expansíveis ocupavam parte da tela principal e exigiam que o usuário fechasse cada seção após a escolha. Acertos agora mostra os valores selecionados em controles compactos e mantém **Todos / A pagar / A receber** no segmentado.
- `app/src/components/seletor-filtro.tsx` apresenta cada lista em `Modal` nativo com `pageSheet`, área segura e rolagem. A escolha fecha a folha. Fechar, deslizar para baixo e o gesto de escape do VoiceOver cancelam a interação. O controle expõe o valor ativo, e cada opção indica se está marcada. A opção de pessoa continua mostrando seu grupo.
- Em `app/src/app/(abas)/acertos.tsx`, **Limpar filtros** fica junto aos controles. `app/src/ui/icone.tsx` fornece a seta do seletor. O filtro de grupo do Histórico mantém sua apresentação anterior. A projeção, o subtotal e o saldo global mantêm a mesma implementação. [Modal do React Native](https://reactnative.dev/docs/modal) · [Área segura no Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/safe-area-context/).
- Os testes em `app/tests/filtros-acertos.test.mjs` e o fixture `app/tests/fixtures/componentes.mjs` cobrem abertura sob demanda, fechamento ao escolher, cancelamento, uma lista com 75 opções, homônimos, limpeza e atualização após pagamento.
- Commit `fix(ux): compacta os seletores de Acertos (#23)`.

### Verificação da estabilização

| Comando em `app/` | Resultado |
| --- | --- |
| `node --test tests/filtros-acertos.test.mjs tests/roles-consolidados.test.mjs tests/teclado-formulario.test.mjs` | 21 testes aprovados, 0 falhas. |
| `npm.cmd test` | 351 testes aprovados, 0 falhas. |
| `npx.cmd tsc --noEmit` | Aprovado. |
| `npm.cmd run lint` | Aprovado. |

O diff com `21d01b9` confirmou que domínio, SQLite, projeções financeiras, dependências, `Tela`, `Campo` e os módulos de teclado da #36 estão intactos. A prévia e a exportação registradas na revisão anterior correspondem à entrega anterior à estabilização.

### Roteiro no iPhone · Estabilização

1. Rode `npx.cmd expo start --go` em `app/` e abra no Expo Go. Use Faculdade e Amigos com pelo menos quatro rolês encerrados em cada grupo para exibir o atalho de histórico no detalhe dos dois.
2. Abra o Histórico de Faculdade pelo detalhe, aplique busca e filtro manual, entre em uma comanda e volte. Confira que os controles mantêm a escolha e que o teclado deixa o campo de busca visível. Abra o Histórico de Amigos e confira o recorte inicial. Em **Grupos → Ver todos os rolês**, confirme a visão geral com os dois grupos.
3. Em Acertos, use dois participantes de mesmo nome em grupos diferentes. Combine direção, Pessoa e Grupo. Confira o nome do grupo de cada pessoa, o fechamento da folha ao selecionar, o subtotal dos resultados e o saldo global. Use **Limpar filtros** para voltar a Todos.
4. Com muitas opções, role a folha até o fim. Repita com texto ampliado e VoiceOver. Confira o anúncio do filtro ativo, a opção marcada e o retorno de foco ao fechar pelo botão, pelo gesto de escape ou ao deslizar. Registre o modelo do iPhone, a versão do iOS e o resultado.

## COMO RETOMAR ESTA SPRINT

1. Leia este arquivo e execute `git status -sb`, `git branch --show-current` e `git log -5 --oneline`. Consulte `git ls-remote --heads origin feat/sprint-ux-polimento-v1` para conferir a publicação.
2. Continue apenas em `feat/sprint-ux-polimento-v1`. Preserve commits e edições locais. A revisão deve usar `feat/identidade-visual-grupos` como base.
3. Confira a etapa indicada abaixo. Atualize este checkpoint antes de iniciar, depois de mudar o código, depois dos testes e antes de cada commit. Envie cada etapa validada à branch de trabalho e confirme o SHA remoto.
4. Execute os comandos de validação dentro de `app/`. Preserve `Tela`, `Campo`, teclado, domínio, SQLite, avatares e os contratos dos registros financeiros.

### CHECKPOINT DE RETOMADA

- **Branch:** `feat/sprint-ux-polimento-v1`.
- **Último commit validado:** o commit de seletores que inclui este checkpoint. Para a ponta remota, use `git ls-remote`.
- **Issue em andamento:** validação manual de #29, #23, #34 e reteste de #36.
- **Estado atual:** PENDENTE DE VALIDAÇÃO MANUAL. As correções da estabilização passaram nos testes automatizados.
- **Última alteração concluída:** seleção compacta em Acertos e sincronização do Histórico com o grupo de entrada.
- **Arquivos modificados:** Histórico, Acertos, seletor de filtro, ícones, testes e este documento.
- **Testes executados:** 21 específicos, 351 na suíte completa, TypeScript e lint.
- **Testes pendentes:** roteiro físico no iPhone, incluindo rolagem da folha, fontes ampliadas e VoiceOver.
- **Problemas conhecidos:** a versão web depende dos dados nativos para os fluxos completos, e os testes de componentes verificam os contratos de navegação e acessibilidade.
- **Próxima ação exata:** executar o roteiro da estabilização no iPhone e anotar os resultados.
- **Comando ou arquivo para retomar:** em `app/`, `npx.cmd expo start --go`. Usar a seção “Roteiro no iPhone · Estabilização”.
- **Cuidados antes de continuar:** manter saldo global, registros, estados acessíveis e componentes protegidos da #36. Conferir a branch com `git status -sb`.
