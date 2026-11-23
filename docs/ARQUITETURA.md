# Arquitetura do Racha

**Versão:** 1.0 — 21/11/2026  
**Estado:** arquitetura proposta para o MVP, decisões de produto confirmadas onde indicado

**Incremento da Issue #8:** núcleo de grupos, participantes, sessões, despesas e
saldos implementado em `app/src/domain/`, em memória e independente da UI.
Contratos e decisões: [Núcleo modular](NUCLEO_MODULAR.md). Persistência e telas de
produto continuam pendentes; a separação do monólito modular foi preservada.

## 1. Contexto e decisões

O Racha é um aplicativo mobile para divisão de despesas de grupos, viagens, moradias e sessões temporais, com cálculo de saldos e propostas de acerto.

**Confirmado pela equipe**
- Dupla iniciante, prazo curto.
- **MVP demonstrável em um único iPhone.**
- Dois iPhones com dados compartilhados ficam para uma evolução posterior, se houver tempo.
- Dependente: pessoa cujo custo é assumido por outra pessoa.
- Compensação entre grupos somente com autorização explícita.
- Aplicativo atual em `app/`, criado com Expo SDK 58, React Native, TypeScript e Expo Router (conferido em `app/package.json`).

**Decisões técnicas propostas**
- Monólito modular dentro do aplicativo: sem backend no primeiro MVP.
- Camadas simples: apresentação, domínio (regras) e dados (persistência).
- Persistência local com SQLite, **ainda não instalada**. Não introduzir até o fluxo básico precisar salvar dados.
- Nada de login, sincronização, Pix, IA de comprovantes ou serviços pagos no MVP.

## 2. Desenho da arquitetura

```text
                   app/src/app/   (rotas e telas)
                             |
                  Componentes + estado de UI
                             |
          Casos de uso / funções do domínio
              |                         |
      Rateios / saldos         Sessões e participantes
                             |
                      Repositórios de dados
                             |
                    SQLite local (planejado)
```

Princípio central: **telas não calculam regras financeiras nem executam SQL diretamente**. Funções do domínio não dependem de React, Expo ou de banco de dados.

A ideia é permitir trocar a persistência local por uma camada remota depois sem reescrever as funções de rateio.

## 3. Organização incremental de pastas

Estrutura **alvo**, não criar pastas vazias antecipadamente:

```text
projeto-racha/
├── AGENTS.md                     # orientações compartilhadas para agentes de IA
├── docs/
│   ├── ARQUITETURA.md
│   ├── REQUISITOS.md
│   └── GUIA_DA_EQUIPE.md
└── app/
    ├── AGENTS.md                 # instruções do template Expo (existente)
    ├── package.json
    └── src/
        ├── app/                  # somente rotas do Expo Router
        ├── components/           # UI reutilizável (já existe)
        ├── domain/               # regras puras: rateios, saldos
        ├── features/             # grupos, despesas, sessões (quando necessário)
        └── database/             # persistência (quando necessária)
```

Não mover arquivos do template sem motivo. Criar `domain/` na primeira implementação de cálculo; criar `database/` quando houver necessidade real de persistência.

## 4. Modelo conceitual mínimo (a validar ao implementar)

- **Grupo**: conjunto de participantes e suas despesas.
- **Participante**: pessoa envolvida nos rateios; não exige login no MVP.
- **Sessão**: evento com início/fim e histórico de presença.
- **Intervalo de presença**: entrada e saída de um participante.
- **Despesa**: valor, descrição, momento, pagador e participantes do rateio.
- **Parcela**: valor atribuído a cada participante daquela despesa.
- **Saldo**: pagamentos efetuados menos parcelas atribuídas, considerando quitações registradas quando esse recurso existir.

Um dependente futuro será associado a um responsável pelo custo. A regra exata de representação de ambos no saldo será detalhada antes da implementação.

## 5. Regras críticas

1. Valores monetários em **centavos inteiros**, nunca `number` com frações de reais para o cálculo.
2. Soma das parcelas = total da despesa, distribuindo os centavos restantes de forma determinística.
3. Pagador ≠ necessariamente consumidor.
4. Presença na sessão sugere participantes; não determina consumo obrigatório.
5. Percentuais devem somar 100%, com tratamento explícito de arredondamento.
6. Compensação de saldos não executa transferências bancárias.
7. Dados de grupos diferentes não são compensados sem autorização.
8. Todos os cálculos financeiros devem ter testes automatizados.

## 6. Primeiro incremento (Issue #2)

Criar uma função pura de rateio igualitário, sem banco nem tela:
- Entrada: valor total em centavos + lista de IDs de participantes.
- Saída: parcelas com ID e valor em centavos.
- Exemplo: 10.000 centavos entre três pessoas → 3.334, 3.333 e 3.333.
- Validar entradas: inteiro não negativo, ao menos um participante, IDs não duplicados.
- Testar soma exata, divisão com resto, uma pessoa e entradas inválidas.

O contrato exato de função será definido na Issue/PR. Não acoplar cálculo ao Expo.

## 7. Evolução: dois iPhones

Quando houver exigência de sincronização real, inserir:
- autenticação e permissões por usuário/grupo;
- backend e banco de dados compartilhado;
- modelo de autorização para compensar entre grupos;
- sincronização e resolução de edições concorrentes;
- políticas de segurança, proteção de dados e trilha de alterações.

Não presumir que o SQLite local compartilha dados entre aparelhos. Definir um contrato para a camada de persistência quando migrar.

## 8. Testes e integração

No diretório `app/`:
- `npx.cmd tsc --noEmit` — verificar tipos (Windows PowerShell; executar via `npx.cmd`).
- `npx.cmd expo lint` — lint; se dependências/configuração faltarem, registrar.
- `npm.cmd test` — testes do motor, cenário do bar e núcleo modular com o executor nativo do Node.

Cada funcionalidade passa por Issue → branch → implementação e testes → Pull Request → revisão → merge.

## 9. Fora do escopo agora

Arquitetura de microserviços, Clean Architecture com múltiplas interfaces sem necessidade, infraestrutura cloud prematura, sincronização multiusuário e publicação em lojas de aplicativos.

## 10. Referências internas

- [Requisitos](REQUISITOS.md)
- [Guia da equipe](GUIA_DA_EQUIPE.md)
- [Instruções para agentes](../AGENTS.md)
