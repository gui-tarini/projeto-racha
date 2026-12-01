# Arquitetura do Racha

**Versão:** 1.0 — 21/11/2026  
**Estado:** núcleo, apresentação mobile (reconstruída do zero em 28/11/2026) e persistência local implementados; validação física no iPhone pendente

**Incremento da Issue #8:** núcleo de grupos, participantes, sessões, despesas e
saldos implementado em `app/src/domain/`, em memória e independente da UI.
Contratos e decisões: [Núcleo modular](NUCLEO_MODULAR.md).

**Incremento da Issue #10:** interface Expo Router integrada ao domínio e ao
repositório SQLite local. Esquema e decisões: [Persistência local](PERSISTENCIA_LOCAL.md).
A separação do monólito modular foi preservada.

**Acerto Flexível (#17–#19):** sugestões exatas/leves integradas à rota
`(abas)/grupos/[grupoId]/resumo`, preservando a navegação e os tokens da `main`.
O núcleo de pagamentos/ajustes (#18) mantém histórico separado do domínio de despesas;
o otimizador (#19) consome saldos pendentes, com busca exata limitada a 16 ativos
e heurística acima desse limite. A adaptação de sugestões aceita esse histórico
e a estratégia, sem modificar os saldos originais das despesas. A tela mantém
o plano atual como padrão e oferece a opção de otimização quando há redução.
A etapa de persistência da #18 grava grupo e histórico no mesmo JSON versionado
(SQLite v2), migra bancos v1 sem alterar despesas e disponibiliza consultas e
eventos no gestor/contexto. No resumo, devedores declaram pagamentos, credores
decidem declarações ou registram diretamente o recebimento. O mesmo histórico
guarda recusas, cancelamentos e decisões de perdão.
Início, Grupos e Acertos usam as mesmas pendências persistidas; o contexto publica
grupos e históricos no mesmo snapshot. Sessões mantêm o recorte original das
despesas, explicitamente identificado, com acesso ao saldo atual do grupo.
Abas e rotas existentes foram preservadas. Validação física no iPhone pendente.
Contratos: [Acerto Flexível](ACERTO_FLEXIVEL.md),
[Pagamentos e ajustes](PAGAMENTOS_E_AJUSTES.md),
[Otimização de transferências](OTIMIZACAO_TRANSFERENCIAS.md).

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

A página pública do projeto fica em `site/` (HTML e CSS estáticos, sem build),
separada de `app/` para não misturar dependências. Publicação e itens a revisar:
[README do site](../site/README.md).

Não mover arquivos do template sem motivo. `domain/` foi criado na Issue #2;
`data/` foi adotado na Issue #10 para persistência e validação dos registros locais.

### Telas e navegação — abas inferiores (redesenho, 28/11/2026)

Referência: [handoff](referencia-visual-redesenho/DESIGN_HANDOFF.md). Três abas
(Expo Router `js-tabs`) e uma pilha raiz para as tarefas curtas.

```text
(abas)/index                                    # Início: comanda aberta, 3 grupos, atalho dos acertos
(abas)/grupos/index                             # Grupos
(abas)/grupos/historico                         # rolês por mês com busca e filtros; ?grupoId= abre os encerrados do grupo
(abas)/grupos/[grupoId]                         # grupo: pessoas, +1, renomear, sessões
(abas)/grupos/[grupoId]/resumo                  # quem paga quem do grupo + compartilhar
(abas)/grupos/[grupoId]/sessoes/[sessaoId]      # sessão: total, mesa, Despesas/Saldos
(abas)/acertos                                  # só o que envolve você, sem compensar entre grupos
quem-sou                       (folha/modal)    # atalho para a mesma seleção de nome do Início
novo-role                      (folha/modal)    # começar sessão (e grupo novo)
despesa                        (folha/modal)    # nova despesa com teclado próprio
encerrar                       (tela cheia)     # rasgar o canhoto para encerrar
```

`despesa` e `encerrar` recebem `grupoId` e `sessaoId` como parâmetros.

Camadas da apresentação:

- `src/components/` — peças do Bloco 1 em uso (`comanda-superficie`,
  `linha-picotada`, `comanda-expansivel`, `valor-dinheiro`, `chip-pessoa`,
  `avatar`), recuperadas do
  histórico do Git sem alteração, com `constants/fontes.ts`.
- `src/ui/` — demais peças visuais. Não conhece SQLite nem regras financeiras.
- `src/features/` — leitura pronta para a tela, sem React e com testes
  (`painel.ts`: situação por grupo; `quem-sou.ts`: ponto de vista pessoal;
  `rasgo.ts`: regra do gesto).
- `src/domain/` intocado; em `src/data/` só entrou `preferencias.ts`. Mesmo
  esquema SQLite financeiro.

Decisões deste incremento:

1. Encerrar é um gesto lateral, para qualquer lado (a aba fica na borda e quase
   não há espaço para a direita). Vibra ao passar da metade; soltar antes não
   muda nada. Com movimento reduzido, há um botão de confirmação.
2. Nova dependência: `expo-haptics ~58.0.8` (incluída no Expo Go), pedida pelo
   handoff para a vibração do corte.
3. A presença ("Na mesa"), que o mockup não mostrava, ficou numa comanda
   expansível na tela da sessão.
4. **“Quem é você?”** é uma preferência do aparelho escolhida no Início e
   compartilhada por todas as telas. O contexto associa o nome aos IDs locais
   dos grupos em que existe uma única correspondência, ignorando caixa e
   espaços extras. Grupos sem vínculo mostram o total a acertar e ficam fora
   das somas pessoais. A preferência fica em `expo-sqlite/kv-store`, fora de
   `racha.db`. Seleções antigas por grupo são lidas até a primeira escolha
   global. A identificação é manual. Acertos mantém “te devem” e “você deve”
   separados para preservar os saldos de cada grupo.
5. Saldos em tinta neutra: o texto e o sinal dizem o lado, não a cor.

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
