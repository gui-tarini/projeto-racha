# AGENTS.md — Projeto Racha

Estas instruções orientam assistentes e agentes de IA que trabalham neste repositório. **São convenções de trabalho, não uma autorização para fazer alterações sem revisão.**

## Contexto
- Dupla iniciante desenvolvendo em prazo curto um MVP de divisão de despesas.
- O MVP deve funcionar em **um iPhone**; sincronização entre dois iPhones é opcional e futura.
- Stack atual: Expo SDK 58, React Native, Expo Router, TypeScript. Código mobile em `app/`.
- Consultar `docs/REQUISITOS.md`, `docs/ARQUITETURA.md` e `docs/GUIA_DA_EQUIPE.md` antes de modificar regras ou estrutura.
- Existe também `app/AGENTS.md`, gerado pelo template Expo: respeitar suas orientações específicas do SDK e preferir a documentação versionada oficial para APIs Expo.

## Modo de trabalho
1. Ler a Issue/tarefa, localizar arquivos relevantes e explicar brevemente o plano.
2. Priorizar alteração mínima, reversível e verificável.
3. **Não implementar funcionalidades extras** nem mudar requisitos, arquitetura ou dependências sem explicar o motivo e registrar a decisão.
4. Não inventar dados, resultados de testes, integrações ou decisões de produto.
5. Para equipe iniciante, explicar em português o objetivo das mudanças, como executar e como testar.
6. Manter funções curtas, nomes expressivos e baixo acoplamento. Evitar abstrações desnecessárias.
7. Indicar arquivos alterados, testes executados e limitações ao concluir.
8. Não realizar merges, exclusões amplas, alterações destrutivas ou operações em produção sem aprovação explícita.

## Regras arquiteturais
- **Telas** em `app/src/app/`; componentes reutilizáveis fora das rotas.
- **Domínio**: cálculos financeiros e regras de negócio em funções TypeScript independentes de React/Expo/SQLite.
- **Dados**: persistência isolada da UI; SQLite local é uma **proposta ainda não implementada**.
- Criar novas pastas e camadas somente quando houver código real para elas.
- Não migrar para backend, autenticação, multi-device ou serviços pagos no MVP sem aprovação.

## Regras financeiras inegociáveis
- Trabalhar em centavos inteiros, sem cálculos de dinheiro em floats.
- Toda soma de parcelas deve ser igual ao total lançado.
- Rateios com resto devem atribuir centavos residuais determinísticamente.
- Pagador e participantes consumidores são conceitos distintos.
- Entrada/saída em sessão define sugestão de participantes, nunca comprova consumo.
- Dependente: seus custos serão atribuídos a responsável, mas detalhes permanecem pendentes.
- Dívidas entre grupos só podem ser compensadas mediante autorização explícita.
- Recalcular saldos **não** significa executar um pagamento real.
- Testar casos normais e extremos (zero participantes, centavos residuais, dados inválidos).

## Git e colaboração
- Branches: `feat/`, `fix/`, `test/`, `docs/`, `chore/`.
- Commits: `feat: ...`, `fix: ...`, etc.
- Preferir Pull Requests para a `main`; nunca fazer force push.
- Não versionar `node_modules/`, `.expo/`, credenciais, tokens ou dados financeiros reais.
- Não alterar arquivos que não sejam necessários para a tarefa.

## Execução / validação no Windows
Executar comandos dentro de `app/`:
- Iniciar: `npx.cmd expo start`
- Tipos: `npx.cmd tsc --noEmit`
- Lint: `npx.cmd expo lint`
- Dependências Expo: `npx.cmd expo install <pacote>` (verificar compatibilidade com a versão atual).
- Testes de domínio: configurar ferramenta mínima na Issue de rateio; não afirmar que passou sem executá-la.

Se algum comando falhar, comunicar a falha e não afirmar que o trabalho está validado.

## Critérios de aceitação
Uma tarefa só está pronta quando segue a Issue, preserva o funcionamento básico do Expo, tem testes para novas regras financeiras e a dupla consegue reproduzir os passos de execução.

## Restrições de escopo
Evitar, por enquanto: microserviços, autenticação, banco cloud, Pix, OCR/IA de notas, sincronização multi-device e refatorações extensas não solicitadas.
