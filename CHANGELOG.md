# Changelog do Projeto Racha

Registro das mudanças, com classificação, autoria, data, horário e mensagem do
commit. Horários apresentados em **America/Sao_Paulo (UTC−03:00)**.
Este registro começa pela integração do Acerto Flexível; não representa todo o
histórico anterior do projeto.

## Não commitado — integração do Acerto Flexível

- **Registro desta entrada:** 29/11/2026 às 15:12:47 (UTC−03:00).
  Esse horário identifica a documentação da entrega, não o instante de cada edição.
- **Quem fez a integração e este changelog:** Codex, assistente de IA, nesta sessão,
  sob solicitação do usuário. A autoria dos commits de origem está na tabela abaixo.
- **Identidade configurada no Git local:** Guilherme Tarini. Isso não confirma
  quem assinará o futuro commit.
- **Branch de trabalho:** `feat/integracao-acerto-flexivel`.
- **Base de arquitetura, navegação e visual:** `main`, commit `3bab0a7`.
- **Origem das funcionalidades:** `feat/acerto-flexivel`, commit `5b3b0ec`.
- **Estado:** alterações locais aguardando revisão; sem commit, hash novo,
  merge ou push. Data e autoria do commit serão as efetivamente gravadas no Git.
- **Mensagem proposta para o commit da integração:**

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

As categorias se referem à mesma entrega local e ao horário de registro acima;
não são commits já criados. Os quatro módulos novos do domínio foram preservados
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
