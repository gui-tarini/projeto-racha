# Arquitetura do Racha

**Versão:** 1.0 — 21/11/2026  
**Estado:** núcleo, apresentação mobile (reconstruída do zero em 28/11/2026) e persistência local implementados; validação física no iPhone pendente

**Incremento da Issue #8:** núcleo de grupos, participantes, sessões, despesas e
saldos implementado em `app/src/domain/`, em memória e independente da UI.
Contratos e decisões: [Núcleo modular](NUCLEO_MODULAR.md).

**Incremento da Issue #10:** interface Expo Router integrada ao domínio e ao
repositório SQLite local. Esquema e decisões: [Persistência local](PERSISTENCIA_LOCAL.md).
A separação do monólito modular foi preservada.

**Issue #18, núcleo em memória:** histórico separado de pagamentos e ajustes,
com eventos imutáveis, decisões manuais e projeção de saldos pendentes. Despesas,
parcelas, saldos originais, SQLite e telas permanecem inalterados nesta etapa.
Modelo, estados e decisões para revisão antes da integração:
[Pagamentos e ajustes](PAGAMENTOS_E_AJUSTES.md).

**Issue #19, núcleo de sugestões:** otimização exata limitada a 16 saldos ativos,
heurística determinística para grupos maiores e alternativa atual preservada.
Consome os saldos pendentes da Issue #18; arredondamento da Issue #17 é posterior
ao plano exato. Contratos, prova, limites e benchmark:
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

Não mover arquivos do template sem motivo. `domain/` foi criado na Issue #2;
`data/` foi adotado na Issue #10 para persistência e validação dos registros locais.

### Telas e navegação — versão "do zero" (`feat/high-fidelity-zero`, 28/11/2026)

Pilha única do Expo Router, sem abas e sem dependências novas. Os caminhos das
rotas foram mantidos (links e rotas tipadas continuam válidos); o que mudou foi o
fluxo e a interface de cada tela.

```text
index                                          # o agora: comandas abertas, último rolê, 2 atalhos
novo-role                     (folha/modal)    # nome, galera e quem chegou (+1) numa tela só
turmas                                         # "Galeras"
historico                                      # fechados por mês, busca (?grupoId= filtra)
grupos/[grupoId]                               # galera: pessoas, +1, renomear, rolês
grupos/[grupoId]/resumo                        # quem paga quem da galera + compartilhar
grupos/[grupoId]/sessoes/[sessaoId]            # a comanda do rolê
grupos/[grupoId]/sessoes/[sessaoId]/despesa (folha/modal)  # lançar gasto com teclado próprio
```

Vocabulário da interface: **rolê** = `Sessao`, **galera** = `Grupo`, **gasto** =
`Despesa`. Domínio, nomes no código e dados gravados não mudaram.

Camadas da apresentação:

- `src/ui/` — biblioteca visual nova (tema, texto, dinheiro, ações, entradas,
  pessoa, recibo, tela). Não conhece SQLite nem regras financeiras.
- `src/features/` — leitura pronta para a tela, sem React e com testes:
  `comanda.ts` (conta do rolê e da galera, texto para compartilhar),
  `teclado-valor.ts` (valor digitado direto em centavos inteiros),
  `pessoas.ts` (nomes, +1, galera automática), `roles.ts` (listas, busca, meses).
- `src/domain/` e `src/data/` — **intocados**: mesmas regras, mesmo esquema SQLite.

Decisões de produto desta versão:

1. Galera nasce ao começar um rolê com gente nova (nome automático, editável
   depois). Não existe mais o passo obrigatório "criar turma → cadastrar pessoas".
2. Quem já chegou é marcado no próprio "começar rolê"; na comanda, tocar na
   pessoa marca saída/volta e quem é da galera mas não veio aparece como "+ Nome".
3. Acompanhante é o −/+ ao lado da pessoa (cota extra). Na galera e na comanda
   ele muda o cadastro (próximos gastos); no lançamento vale só para aquele gasto.
4. Valor do gasto no teclado próprio, estilo maquininha: cada dígito entra em
   centavos, sem vírgula e sem float. Limite de 11 dígitos (R$ 999.999.999,99).
5. Fechar a conta pede uma confirmação no rodapé e nunca é bloqueado: quem
   não marcou saída sai junto, no horário do fechamento (regra do domínio).
6. Acerto ("quem paga quem") vem antes dos saldos e pode ser enviado pelo
   compartilhamento do sistema. O texto deixa claro que o app não paga nada.

Componentes antigos de `src/components/`, `src/hooks/`, `constants/theme.ts`,
`constants/fontes.ts`, `global.css` e `css.d.ts` não são mais usados pela nova
interface e podem ser removidos com `git rm` (ver README do app).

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
