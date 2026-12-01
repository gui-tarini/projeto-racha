# Racha · Sprint noturna de polimento UX/UI

- Origem `feat/identidade-visual-grupos` em `925a95c246cc0158e8118b7d2c5e2c9440e56299`.
- Trabalho em `feat/sprint-ux-polimento-v1`, iniciada no mesmo commit.
- `main` e `origin/main` em `190c78e75746e3b8691fb14899231628748f691e` após `git fetch origin`. A origem tem um commit a mais que a main, com a identidade da #30. Ambas já incluem o saldo líquido da #27 e o foco da #36.
- Último conjunto validado na sprint: #31, destinado ao commit `feat(ux): melhora estados vazios e orientações (#31)`.
- Último checkpoint em 30/11/2026 às 21:40:15 (America/Sao_Paulo).

O objetivo é dar próximos passos úteis nos estados vazios, esclarecer o histórico financeiro e facilitar a consulta a acertos e rolês com os dados já existentes.

| Issue | Estado | Próxima verificação |
| --- | --- | --- |
| #31 · Estados vazios | TESTADA | Sete cenários novos. Conferir leitura e ações no iPhone. |
| #26 · Histórico financeiro | NÃO INICIADA | Oito eventos, ícones, textos e valores. |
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

Referências conferidas na abertura: `AGENTS.md`, `app/AGENTS.md`, arquitetura, changelog, handoff visual, PDF da marca v1.0 (SHA-256 iniciado em `b5c3093f`), Issues #23, #26, #29, #30, #31, #34, #36 e referência do Expo SDK 58.

## COMO RETOMAR ESTA SPRINT

1. Leia este arquivo e execute `git status -sb`, `git branch --show-current` e `git log -5 --oneline`. Consulte `git ls-remote --heads origin feat/sprint-ux-polimento-v1` para conferir a publicação.
2. Continue apenas em `feat/sprint-ux-polimento-v1`. Preserve commits e edições locais. A revisão deve usar `feat/identidade-visual-grupos` como base.
3. Confira a etapa indicada abaixo. Atualize este checkpoint antes de iniciar, depois de mudar o código, depois dos testes e antes de cada commit. Envie cada etapa validada à branch de trabalho e confirme o SHA remoto.
4. Execute os comandos de validação dentro de `app/`. Preserve `Tela`, `Campo`, teclado, domínio, SQLite, avatares e os contratos dos registros financeiros.

### CHECKPOINT DE RETOMADA

- **Branch:** `feat/sprint-ux-polimento-v1`.
- **Último commit publicado:** a branch de trabalho ainda não existe no remoto. A origem publicada aponta para `925a95c`.
- **Issue em andamento:** #31, pronta para commit e push.
- **Estado atual:** TESTADA, validação física pendente.
- **Última alteração concluída:** estados vazios de #31 e sete cenários de teste.
- **Arquivos modificados:** seis telas, `app/src/ui/estado-vazio.tsx`, `app/tests/estados-vazios.test.mjs` e este documento.
- **Testes executados:** 13 específicos, 337 na suíte completa, TypeScript e lint.
- **Testes pendentes:** validação em iPhone.
- **Problemas conhecidos:** a versão web do app depende dos dados nativos para os fluxos completos.
- **Próxima ação exata:** registrar e enviar o commit #31. Após conferir o SHA remoto, iniciar a #26.
- **Comando ou arquivo para retomar:** `app/src/app/(abas)/acertos.tsx`.
- **Cuidados antes de continuar:** manter saldo global, acesso ao histórico, semântica de pendências e componentes protegidos da #36.
