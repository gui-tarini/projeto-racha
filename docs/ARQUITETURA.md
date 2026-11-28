# Arquitetura do Racha

**Versão:** 1.0 — 21/11/2026  
**Estado:** núcleo, apresentação mobile e persistência local implementados; validação física no iPhone pendente

**Incremento da Issue #8:** núcleo de grupos, participantes, sessões, despesas e
saldos implementado em `app/src/domain/`, em memória e independente da UI.
Contratos e decisões: [Núcleo modular](NUCLEO_MODULAR.md).

**Incremento da Issue #10:** interface Expo Router integrada ao domínio e ao
repositório SQLite local. Esquema e decisões: [Persistência local](PERSISTENCIA_LOCAL.md).
A separação do monólito modular foi preservada.

## 1. Contexto e decisões

O Racha é um aplicativo mobile para divisão de despesas de grupos, viagens, moradias e sessões temporais, com cálculo de saldos e propostas de acerto.

**Confirmado pela equipe**
- Dupla iniciante, prazo curto.
- **MVP demonstrável em um único iPhone.**
- Dois iPhones com dados compartilhados ficam para uma evolução posterior, se houver tempo.
- Dependente: pessoa cujo custo é assumido por outra pessoa.
- Compensação entre grupos somente com autorização explícita.
- Aplicativo atual em `app/`, criado com Expo SDK 58, React Native, TypeScript e Expo Router (conferido em `app/package.json`).

**Decisões técnicas do MVP**
- Monólito modular dentro do aplicativo: sem backend no primeiro MVP.
- Camadas simples: apresentação, domínio (regras) e dados (persistência).
- Persistência local com `expo-sqlite ~58.0.18`, compatível com a SDK 58 e incluído no Expo Go.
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
                    SQLite local (racha.db)
```

Princípio central: **telas não calculam regras financeiras nem executam SQL diretamente**. Funções do domínio não dependem de React, Expo ou de banco de dados.

A ideia é permitir trocar a persistência local por uma camada remota depois sem reescrever as funções de rateio.

## 3. Organização incremental de pastas

Estrutura incremental, sem criar pastas vazias antecipadamente:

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
        ├── features/             # estado e integração dos fluxos
        └── data/                 # repositório SQLite e reconstrução validada
```

Não mover arquivos do template sem motivo. `domain/` foi criado na Issue #2;
`data/` foi adotado na Issue #10 para persistência e validação dos registros locais.

### Telas e navegação (decisão de 28/11/2026)

Pilha única do Expo Router, sem abas nem dependências novas:

```text
index                                          # só rolês abertos e atalhos
novo-role                                      # escolhe a turma e começa
turmas                                         # lista de turmas
historico                                      # encerrados, com busca (?grupoId= filtra)
grupos/[grupoId]                               # pessoas e últimos 3 rolês da turma
grupos/[grupoId]/resumo                        # acertos da turma
grupos/[grupoId]/sessoes/[sessaoId]            # o rolê
grupos/[grupoId]/sessoes/[sessaoId]/despesa    # nova despesa
```

Nos textos da interface, **rolê** é a `Sessao` e **turma** é o `Grupo`. O domínio,
os nomes no código e os dados gravados não mudaram. A listagem e a busca ficam em
`app/src/features/roles.ts`, sem React, com testes. A busca considera o nome do
rolê, o da turma e quem esteve, pagou ou consumiu naquele rolê. Sem nome digitado,
o rolê recebe "Rolê de DD/MM".

## 4. Modelo conceitual mínimo (a validar ao implementar)

- **Grupo**: conjunto de participantes e suas despesas.
- **Participante**: pessoa envolvida nos rateios; não exige login no MVP.
- **Sessão**: evento com início/fim e histórico de presença.
- **Intervalo de presença**: entrada e saída de um participante.
- **Despesa**: valor, descrição, momento, pagador e participantes do rateio.
- **Parcela**: valor atribuído a cada participante daquela despesa.
- **Saldo**: pagamentos efetuados menos parcelas atribuídas, considerando quitações registradas quando esse recurso existir.

**Acompanhante (cotas da própria pessoa, decisão de 28/11/2026):** `Participante`
tem `acompanhantes` (0 a 20, omitido quando zero). Cada um é uma cota extra na parte
da pessoa; não entra na lista de presença, não paga e não tem saldo próprio. A
despesa guarda a foto das `cotas` usadas, então mudar o cadastro não altera contas
já lançadas, e uma exceção vale só naquela despesa. O residual segue a ordem dos
consumidores, no máximo um centavo por cota.

Motivo: o cadastro "Acompanhante de Fulano" criava uma pessoa solta, com presença e
saldo próprios. Registros antigos nesse formato **não são migrados** (isso mudaria
saldos já calculados). Dados gravados com cotas não abrem em versões anteriores do
app. Não é o RF-10 completo: não há dependente nomeado com detalhes próprios.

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
- `npm.cmd test` — domínio, cenário do bar, conversão de valores, integração e persistência com SQLite real do Node.
- `npx.cmd expo install --check` — compatibilidade das dependências instaladas.

Cada funcionalidade passa por Issue → branch → implementação e testes → Pull Request → revisão → merge.

## 9. Fora do escopo agora

Arquitetura de microserviços, Clean Architecture com múltiplas interfaces sem necessidade, infraestrutura cloud prematura, sincronização multiusuário e publicação em lojas de aplicativos.

## 10. Referências internas

- [Requisitos](REQUISITOS.md)
- [Guia da equipe](GUIA_DA_EQUIPE.md)
- [Instruções para agentes](../AGENTS.md)
