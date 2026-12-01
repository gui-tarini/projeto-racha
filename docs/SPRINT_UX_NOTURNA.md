# Racha · Sprint noturna de polimento UX/UI

- Origem `feat/identidade-visual-grupos` em `925a95c246cc0158e8118b7d2c5e2c9440e56299`.
- Trabalho em `feat/sprint-ux-polimento-v1`, iniciada no mesmo commit.
- `main` e `origin/main` em `190c78e75746e3b8691fb14899231628748f691e` após `git fetch origin`. A origem tem um commit a mais que a main, com a identidade da #30. Ambas já incluem o saldo líquido da #27 e o foco da #36.
- Último commit validado na sprint: `fee1e6d` (#23), confirmado no remoto.
- Último checkpoint em 01/12/2026 às 05:58:10 (America/Sao_Paulo).

O objetivo é dar próximos passos úteis nos estados vazios, esclarecer o histórico financeiro e facilitar a consulta a acertos e rolês com os dados já existentes.

| Issue | Estado | Próxima verificação |
| --- | --- | --- |
| #31 · Estados vazios | TESTADA | Sete cenários novos. Conferir leitura e ações no iPhone. |
| #26 · Histórico financeiro | TESTADA | Oito eventos, ícones, textos e valores. Restam escala de cinza e VoiceOver no iPhone. |
| #23 · Filtros de Acertos | TESTADA | 48 interseções, seleção acessível e atualização após pagamentos. Conferir encaixe no iPhone. |
| #29 · Visão de rolês | TESTADA | Consulta geral e Histórico no mesmo destino. Conferir retorno e teclado no iPhone. |
| #30 · Identidade de grupos | TESTADA | Entregue na origem. Preservar a cor por ID e a diferença entre formas. |
| #34 · Acessibilidade | EM ANDAMENTO | Verificações de contraste, rótulos e toque. VoiceOver e fonte ampliada ficam para o iPhone. |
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

Referências conferidas na abertura: `AGENTS.md`, `app/AGENTS.md`, arquitetura, changelog, handoff visual, PDF da marca v1.0 (SHA-256 iniciado em `b5c3093f`), Issues #23, #26, #29, #30, #31, #34, #36 e referência do Expo SDK 58.

## COMO RETOMAR ESTA SPRINT

1. Leia este arquivo e execute `git status -sb`, `git branch --show-current` e `git log -5 --oneline`. Consulte `git ls-remote --heads origin feat/sprint-ux-polimento-v1` para conferir a publicação.
2. Continue apenas em `feat/sprint-ux-polimento-v1`. Preserve commits e edições locais. A revisão deve usar `feat/identidade-visual-grupos` como base.
3. Confira a etapa indicada abaixo. Atualize este checkpoint antes de iniciar, depois de mudar o código, depois dos testes e antes de cada commit. Envie cada etapa validada à branch de trabalho e confirme o SHA remoto.
4. Execute os comandos de validação dentro de `app/`. Preserve `Tela`, `Campo`, teclado, domínio, SQLite, avatares e os contratos dos registros financeiros.

### CHECKPOINT DE RETOMADA

- **Branch:** `feat/sprint-ux-polimento-v1`.
- **Último commit publicado:** `fee1e6d` (#23).
- **Issue em andamento:** #29.
- **Estado atual:** TESTADA, pronta para publicar. Exportação iOS da sprint em execução.
- **Última alteração concluída:** consulta geral e consulta por grupo na mesma rota.
- **Arquivos modificados:** lista e Histórico de Grupos, projeção de rolês, testes e documentação.
- **Testes executados:** #29 com 26 específicos, 348 na suíte completa, TypeScript e lint.
- **Testes pendentes:** resultado da exportação iOS e validação no iPhone.
- **Problemas conhecidos:** a versão web do app depende dos dados nativos para os fluxos completos.
- **Próxima ação exata:** publicar #29, conferir a exportação e registrar o fechamento da sprint.
- **Comando ou arquivo para retomar:** `app/src/features/roles.ts` e `app/src/app/(abas)/grupos/historico.tsx`.
- **Cuidados antes de continuar:** manter saldo global, acesso ao histórico, semântica de pendências e componentes protegidos da #36.
