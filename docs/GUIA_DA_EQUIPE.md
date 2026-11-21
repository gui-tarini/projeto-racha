# Racha — Guia da equipe
Versão 1.0 · 21/11/2026

## Objetivo
Desenvolver um protótipo mobile para dividir despesas, aprender e colaborar com transparência. Dupla iniciante com tempo limitado: priorizar funcionamento e testes antes de adicionar funcionalidades.

## Fluxo GitHub
1. Criar ou escolher uma **Issue** com critérios de aceitação.
2. Na pasta do repositório, atualizar a main: `git switch main` e `git pull origin main`.
3. Criar uma branch por tarefa: `git switch -c feat/nome` (ou `fix/`, `docs/`, `test/`).
4. Desenvolver, executar e testar.
5. Fazer commit descritivo: `git add <arquivos>` e `git commit -m "feat: descreve mudança"`.
6. Publicar: `git push -u origin nome-da-branch`.
7. Abrir PR para `main`, com o que mudou e como testar; o colega revisa antes do merge.
8. Marcar a Issue concluída após integrar o PR.

Evitar commits diretos na main, `git push --force` e alterações simultâneas nos mesmos arquivos sem combinar.

## Padrões
- Issues: objetivo, descrição e critérios verificáveis.
- Branches: `feat/`, `fix/`, `docs/`, `test/`, `chore/`.
- Commits: `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.
- Organização: Backlog → Todo → In Progress → Done.
- Um responsável principal por tarefa, revisão cruzada sempre que possível.

## Definição de pronto
Atende aos critérios da Issue; funciona localmente; não introduz erro conhecido no fluxo principal; alterações financeiras estão cobertas por testes; PR revisado; nenhuma chave ou dado privado foi exposto.

## Segurança e dados
Não versionar `node_modules/`, `.expo/` ou arquivos de segredos. Usar dados fictícios para testes. Compensar saldos não transfere dinheiro. Não compartilhar saldos de grupos diferentes sem autorização.

## Uso de IA
IA pode explicar, sugerir e revisar código, mas a dupla deve entender, executar e validar cada alteração. Documentar decisões confirmadas e dúvidas abertas.

## Organização técnica
O aplicativo fica em `app/`. Documentos ficam em `docs/`. Código de cálculos financeiros deverá ser separado das telas para facilitar testes. 
