# Racha · Sprint noturna de polimento UX/UI

- Origem `feat/identidade-visual-grupos` em `925a95c246cc0158e8118b7d2c5e2c9440e56299`.
- Trabalho em `feat/sprint-ux-polimento-v1`, iniciada no mesmo commit.
- `main` e `origin/main` em `190c78e75746e3b8691fb14899231628748f691e` após `git fetch origin`. A origem tem um commit a mais que a main, com a identidade da #30. Ambas já incluem o saldo líquido da #27 e o foco da #36.
- Último commit validado na sprint: `b21d2ce` (#31), confirmado no remoto.
- Último checkpoint em 30/11/2026 às 21:45:16 (America/Sao_Paulo).

O objetivo é dar próximos passos úteis nos estados vazios, esclarecer o histórico financeiro e facilitar a consulta a acertos e rolês com os dados já existentes.

| Issue | Estado | Próxima verificação |
| --- | --- | --- |
| #31 · Estados vazios | TESTADA | Sete cenários novos. Conferir leitura e ações no iPhone. |
| #26 · Histórico financeiro | TESTADA | Oito eventos, ícones, textos e valores. Restam escala de cinza e VoiceOver no iPhone. |
| #23 · Filtros de Acertos | NÃO INICIADA | Ids locais e subtotal separado do resumo global. |
| #29 · Visão de rolês | NÃO INICIADA | Avaliar depois das três etapas obrigatórias. |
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

Referências conferidas na abertura: `AGENTS.md`, `app/AGENTS.md`, arquitetura, changelog, handoff visual, PDF da marca v1.0 (SHA-256 iniciado em `b5c3093f`), Issues #23, #26, #29, #30, #31, #34, #36 e referência do Expo SDK 58.

## COMO RETOMAR ESTA SPRINT

1. Leia este arquivo e execute `git status -sb`, `git branch --show-current` e `git log -5 --oneline`. Consulte `git ls-remote --heads origin feat/sprint-ux-polimento-v1` para conferir a publicação.
2. Continue apenas em `feat/sprint-ux-polimento-v1`. Preserve commits e edições locais. A revisão deve usar `feat/identidade-visual-grupos` como base.
3. Confira a etapa indicada abaixo. Atualize este checkpoint antes de iniciar, depois de mudar o código, depois dos testes e antes de cada commit. Envie cada etapa validada à branch de trabalho e confirme o SHA remoto.
4. Execute os comandos de validação dentro de `app/`. Preserve `Tela`, `Campo`, teclado, domínio, SQLite, avatares e os contratos dos registros financeiros.

### CHECKPOINT DE RETOMADA

- **Branch:** `feat/sprint-ux-polimento-v1`.
- **Último commit publicado:** `b21d2ce` (#31).
- **Issue em andamento:** #26.
- **Estado atual:** TESTADA, pronta para publicar.
- **Última alteração concluída:** indicadores e hierarquia dos oito tipos de evento.
- **Arquivos modificados:** `historico-acertos.tsx`, `acertos-apresentacao.ts`, `icone.tsx`, teste do histórico e este documento.
- **Testes executados:** #26 com 39 específicos, 339 na suíte completa, TypeScript e lint.
- **Testes pendentes:** validação em iPhone.
- **Problemas conhecidos:** a versão web do app depende dos dados nativos para os fluxos completos.
- **Próxima ação exata:** publicar #26 e, após conferir o SHA remoto, iniciar a #23.
- **Comando ou arquivo para retomar:** `app/src/components/historico-acertos.tsx`.
- **Cuidados antes de continuar:** manter saldo global, acesso ao histórico, semântica de pendências e componentes protegidos da #36.
