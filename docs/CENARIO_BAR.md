# Cenário de demonstração do bar — Issue #3

Referências: [Issue #3](https://github.com/gui-tarini/projeto-racha/issues/3),
[requisitos](REQUISITOS.md), [arquitetura](ARQUITETURA.md) e
[guia da equipe](GUIA_DA_EQUIPE.md).

## Objetivo e estado atual

Preparar a referência para demonstrar uma sessão de bar em um único iPhone:
duas despesas de R$ 100,00, com chegadas em momentos diferentes, geram consumo
acumulado de Ana R$ 75,00, Bruno R$ 75,00, Carla R$ 25,00 e Diego R$ 25,00.

A Issue #10 implementou o fluxo mobile em `app/src/app/` e a persistência SQLite
local. O roteiro abaixo pode ser reproduzido pela interface; a validação física
no iPhone ainda não foi realizada neste ambiente Windows. Consulte o
[README](../app/README.md) para iniciar no Expo Go.
A Issue #3 entregou documentação e testes. A Issue #8 implementou o núcleo de
domínio em memória e testes integrados, sem telas, banco ou novas dependências;
consulte os [contratos e decisões do núcleo](NUCLEO_MODULAR.md) e as
[decisões de persistência](PERSISTENCIA_LOCAL.md).

## Premissas da demonstração

- Todos os nomes, IDs e horários abaixo são fictícios e servem apenas ao roteiro.
- Grupo `grupo-bar`, nome “Bar”; sessão `sessao-bar`, nome “Noite no bar”. Os quatro
  participantes podem estar cadastrados no grupo antes de estarem presentes.
- Todos são participantes independentes, sem dependentes ou outros grupos.
- O valor de cada despesa é `10000` centavos. Cálculos usam somente centavos inteiros.
- Presença sugere consumidores; o usuário confirma a seleção de cada despesa.
  A entrada posterior de alguém não altera a seleção já confirmada.
- Para completar os exemplos de pagamento, **somente neste roteiro**, Ana paga
  a primeira despesa e Bruno paga a segunda. São dados de demonstração, não uma
  regra de produto: o pagador pode ser diferente dos consumidores.
- Os R$ 75/75/25/25 são **consumo acumulado**, não saldo líquido ou transferência.

## Sequência de ações e resultado visível esperado

Os horários são ilustrativos e indicam a ordem dos eventos no mesmo dia. No
aplicativo, cada ação registra a data/hora atual do aparelho, sem digitar os
horários deste documento.

| Etapa | Ação no aplicativo | Resultado esperado na interface |
| --- | --- | --- |
| 1 | Criar/abrir o grupo “Bar” e cadastrar Ana (`ana`), Bruno (`bruno`), Carla (`carla`) e Diego (`diego`). | Quatro membros cadastrados; isso não registra presença. |
| 2 | Iniciar “Noite no bar” às 19:00. Registrar entrada de Ana e Bruno. | Sessão aberta; presentes: Ana e Bruno. |
| 3 | Às 19:10, lançar “Primeira despesa”: R$ 100,00, paga por Ana, rateio igualitário. Conferir e confirmar consumidores Ana e Bruno. | Parcelas de R$ 50,00 para cada um; Carla e Diego sem consumo. |
| 4 | Às 19:30, registrar entrada de Carla e Diego. | Quatro presentes; primeira despesa continua entre Ana e Bruno. |
| 5 | Às 19:40, lançar “Segunda despesa”: R$ 100,00, paga por Bruno, rateio igualitário. Conferir e confirmar os quatro consumidores. | Parcela de R$ 25,00 para cada um. |
| 6 | Consultar despesas e resumo por participante. | Total lançado R$ 200,00; consumo de R$ 75/75/25/25, conforme tabela abaixo. |
| 7 | Às 20:00, registrar a saída dos quatro; encerrar a sessão às 20:05 e consultar seu histórico. | Ninguém presente, sessão encerrada; despesas e consumo preservados. Sair não apaga consumo. |
| 8 | Após os salvamentos, fechar o Expo Go pelo seletor do iPhone, reabrir o mesmo projeto e consultar a sessão encerrada. | Grupo, sessão, presenças e despesas recuperados com os mesmos valores. |

Neste roteiro as saídas são registradas antes de encerrar. Desde 28/11/2026 isso é
opcional: ao encerrar, quem não marcou saída sai no horário do encerramento.

### Conferência obrigatória

| Participante | Primeira despesa | Segunda despesa | Consumo acumulado | Centavos acumulados |
| --- | ---: | ---: | ---: | ---: |
| Ana | R$ 50,00 | R$ 25,00 | **R$ 75,00** | 7500 |
| Bruno | R$ 50,00 | R$ 25,00 | **R$ 75,00** | 7500 |
| Carla | R$ 0,00 | R$ 25,00 | **R$ 25,00** | 2500 |
| Diego | R$ 0,00 | R$ 25,00 | **R$ 25,00** | 2500 |
| Total | R$ 100,00 | R$ 100,00 | **R$ 200,00** | 20000 |

Carla e Diego não têm parcelas na primeira despesa; o zero da tabela significa
ausência de consumo, não inclusão deles naquele rateio.

Com os pagadores fictícios escolhidos, o futuro saldo (`pago − consumo`) seria:
Ana `+2500`, Bruno `+2500`, Carla `−2500` e Diego `−2500` centavos. A soma é zero.
Uma sugestão possível seria Carla pagar R$ 25,00 a Ana e Diego pagar R$ 25,00 a
Bruno; existem outras soluções equivalentes. O núcleo da Issue #8 calcula esses
saldos e sugestões, validados no teste integrado. Exibir uma sugestão não executa pagamento.

## Dados necessários

O modelo conceitual da Issue #3 agora tem contratos em `app/src/domain/modelos.ts`,
sem definir um esquema de banco. IDs ligam os registros sem
depender dos nomes exibidos. Campos de data/hora devem representar instantes
completos com fuso; os horários abreviados do roteiro são apenas para leitura.

| Conceito | Dados mínimos | Exemplo e finalidade |
| --- | --- | --- |
| Grupo | `id`, `nome`, coleções de participantes, sessões e despesas | `grupo-bar`, “Bar”, membros com IDs `ana`, `bruno`, `carla`, `diego`. Delimita os dados deste grupo. |
| Participante | `id`, `nome` | `ana`, “Ana”; equivalente para os demais. Não requer conta/login. |
| Sessão | `id`, `grupoId`, `nome`, `inicioEm`, `fimEm`, `presencas` | `sessao-bar`, `grupo-bar`, “Noite no bar”, 19:00–20:05. Fim `null` enquanto aberta. |
| Intervalo de presença | `participanteId`, `entradaEm`, `saidaEm`, dentro da sessão correspondente | Ana e Bruno 19:00–20:00; Carla e Diego 19:30–20:00. Saída `null` enquanto presentes. Cada retorno cria outro intervalo. |
| Despesa | `id`, `grupoId`, `sessaoId`, `descricao`, `valorCentavos`, `ocorridaEm`, `pagadorId`, lista ordenada `consumidoresIds`, `parcelas` | Dois registros de `10000`, com pagador e consumidores separados. A seleção é própria da despesa. Somente rateio igualitário nesta etapa. |
| Parcela calculada | vínculo com a despesa, `participanteId`, `valorCentavos` | O motor retorna `{ participanteId, valorCentavos }`; quem o chama mantém o vínculo com a despesa. |
| Resumo derivado | `participanteId`, `consumoCentavos`, `pagoCentavos`, `saldoCentavos` | Soma das parcelas e pagamentos por ID; não é uma terceira despesa. Armazenar ou recalcular parcelas/resumos será definido ao implementar a persistência. |

Dados das duas despesas, expressos em centavos:

```json
[
  {
    "id": "despesa-1",
    "grupoId": "grupo-bar",
    "sessaoId": "sessao-bar",
    "descricao": "Primeira despesa",
    "valorCentavos": 10000,
    "ocorridaEm": "2026-11-23T19:10:00-03:00",
    "pagadorId": "ana",
    "consumidoresIds": ["ana", "bruno"]
  },
  {
    "id": "despesa-2",
    "grupoId": "grupo-bar",
    "sessaoId": "sessao-bar",
    "descricao": "Segunda despesa",
    "valorCentavos": 10000,
    "ocorridaEm": "2026-11-23T19:40:00-03:00",
    "pagadorId": "bruno",
    "consumidoresIds": ["ana", "bruno", "carla", "diego"]
  }
]
```

A presença fornece apenas uma sugestão inicial. Por exemplo, Diego pode estar
presente às 19:40 e ser desmarcado se não consumir. O motor recebe os consumidores
confirmados, sem inferi-los de horários ou do pagador. Para preservar o resultado
com centavos residuais, a ordem confirmada dos IDs também deve ser preservada:
os primeiros IDs recebem um centavo adicional até distribuir o resto.

## Implementação existente e funcionalidades faltantes

`app/src/domain/rateio-igualitario.ts` exporta a função pura
`ratearIgualmente(totalCentavos, participantesIds)`. Ela valida total inteiro
seguro não negativo, lista não vazia, IDs de texto não vazios e sem duplicatas;
retorna parcelas cuja soma é o total, distribuindo o resto na ordem recebida,
sem alterar a entrada. Não conhece grupo, sessão, presença, pagador ou armazenamento.

| Requisito | Estado e trabalho necessário para o aplicativo |
| --- | --- |
| RF-01 — grupos e participantes | Cadastro, seleção e renomeação implementados na interface e no domínio. |
| RF-02 — sessões | Início, encerramento e consulta do histórico integrados à interface. |
| RF-03 — presença | Entradas/saídas, presentes e histórico integrados à interface. |
| RF-04 — despesas | Formulário e registro integrado, com valores convertidos para centavos inteiros. |
| RF-05 — sugestão editável | Presentes sugeridos; consumidores podem ser marcados/desmarcados antes de confirmar. |
| RF-06 — rateio igualitário | Motor reutilizado e parcelas confirmadas exibidas no histórico. |
| Resumo de consumo / RF-08 | Pagos, consumo, saldos e sugestões exibidos por grupo. |
| RF-09 / RNF-07 — persistência | Repositório SQLite implementado; testes de reabertura no Node passaram. Reabertura física no iPhone ainda precisa ser verificada. |

As próximas implementações devem manter o monólito modular: rotas e telas em
`app/src/app/`, cálculos e regras puras em `app/src/domain/`, persistência isolada
da UI quando necessária. Não criar camadas vazias antecipadamente. O código
adicionado na Issue #3 ficou em testes; a Issue #8 implementou os módulos de domínio.

Rateio percentual, dependentes, compensação entre grupos, pagamentos parciais,
login, backend e sincronização não são necessários para este cenário e não são
implementados aqui. Isso não altera a classificação dos requisitos existentes.

## Como executar e verificar

Com as dependências do projeto instaladas e **Node.js 24.12 ou superior**, execute
no PowerShell a partir da raiz do repositório:

```powershell
cd app
node --version
npm.cmd test
npx.cmd tsc --noEmit
npx.cmd expo lint
```

Para executar somente o cenário:

```powershell
node --test tests/cenario-bar.test.mjs
```

`npm.cmd test` executa todos os arquivos `tests/*.test.mjs`, incluindo os testes
anteriores do motor. Os novos testes importam o TypeScript real, usando o suporte
nativo do Node e `node:test`/`node:assert`, sem dependências adicionais.

Cobertura desta Issue:

- Duas despesas de `10000`, parcelas intermediárias, totais finais de
  `7500/7500/2500/2500` e conservação dos `20000` centavos.
- Chegada posterior não muda a seleção da primeira despesa nem seu recálculo.
- Variação com Diego presente e excluído manualmente da segunda despesa.
- Variação com duas despesas de `10001`, conservando os `20002` centavos e
  atribuindo o resto ao primeiro ID de cada seleção.

A suíte anterior continua cobrindo zero participantes, total zero, IDs e valores
inválidos, duplicatas e limites de precisão. A soma de consumo usada nos novos
testes é apoio local à conferência, sem constituir implementação de saldo.
Os testes originais da Issue #3 não validam cadastro, gestão de presença, saídas
ou encerramento. Essas operações agora são cobertas pelos testes dos módulos e
por `nucleo-integrado.test.mjs`, na Issue #8. A persistência e o fluxo mobile foram
implementados na Issue #10, mas a verificação física no iPhone continua pendente.
Os novos testes de persistência usam SQLite real do Node e não o bridge nativo.
Os arquivos `.mjs` verificam comportamento em execução; `tsc` verifica os arquivos
TypeScript conforme a configuração existente.

Para abrir o aplicativo atual, use `npx.cmd expo start` e o Expo Go. Repetir a sequência acima no iPhone,
conferindo parcelas, histórico após saídas e recuperação após reabrir o app.

## Decisões e próximos passos

- A Issue #8 definiu contratos e regras de horários, retornos e encerramento no
  [documento do núcleo](NUCLEO_MODULAR.md). Operações são cronológicas; encerrar
  não exige saídas (revisto em 28/11/2026). Edição retroativa fica para outra entrega.
- A Issue #10 armazena o grupo completo em SQLite, incluindo parcelas e seleção
  ordenada. A reconstrução valida os valores armazenados e rejeita divergências.
- A política atual de acertos segue a ordem de cadastro dos participantes, sem
  prometer o menor número de transferências. Os pagadores deste roteiro são exemplos.

Esses pontos não impedem validar o consumo obrigatório com o motor atual.
