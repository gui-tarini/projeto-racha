# Pagamentos e ajustes — Issue #18

## Estado atual — persistência e interface, 29/11/2026

O histórico agora é persistido com o grupo no envelope JSON de formato 2 do
SQLite. A migração v1 → v2 preserva o JSON original das despesas e acrescenta
histórico vazio em transação. Carregamento reconstrói grupo e histórico pelas
regras do domínio. Controle de revisão compartilhado protege despesas e eventos;
gravações de novas despesas preservam eventos já registrados.

`restaurarHistoricoAcertos(grupo, valor)` é a nova entrada de reconstrução de dados
externos. Reutiliza as mesmas validações e projeção do núcleo, sem novos estados
ou alterações dos limites. `RepositorioGrupos.registrarAcerto` acrescenta um evento
e salva atomicamente. `GestorGrupos` e `useGrupos()` expõem `consultarAcertos` e
`registrarAcerto`, agora conectados à interface do resumo do grupo. O contexto
também publica `historicos` junto com `grupos`, em um único snapshot, para todos
os indicadores e compartilhamentos.

A confirmação permanece exclusivamente manual. Selecionar participante local não
autentica o operador. O perdão continua limitado provisoriamente ao residual
integral de 1 a 99 centavos, com aceite do credor; não há reversão de estados finais.
A interface oferece “Já paguei” para o devedor identificado, com valor editável e
revisão da declaração. O credor pode confirmar ou recusar a declaração existente.
O devedor pode cancelá-la enquanto estiver pendente. Na transferência sem
declaração pendente entre o par, o credor pode usar “Já recebi” e digitar no
teclado do app, que coloca a vírgula automaticamente. Para R$ 30,00, digite
3000. O atalho “Usar valor exato” preenche os centavos da transferência,
inclusive no modo Leve. Depois, pode ajustar o valor e conferir
a origem, o destino e o saldo antes e depois. Confirmar grava um
recebimento manual que reduz o saldo imediatamente. Falhas preservam a revisão
e os IDs para uma nova tentativa.

Diferenças elegíveis permitem proposta de perdão e decisão exclusiva do credor.
Histórico financeiro mostra cada evento, valor, envolvidos, autoria declarada,
data/hora local e motivo do ajuste, separando perdão de dinheiro recebido.
Trocar grupo ou identidade reinicia os formulários/modos e invalida callbacks da
identidade anterior. A navegação existente e os algoritmos #17/#19 foram mantidos.

Contrato do formato, transações, exclusão, APIs, limitações e conexão futura:
[Persistência local — evolução v2](PERSISTENCIA_LOCAL.md#evolução-v2--persistência-financeira-da-issue-18).
Os registros abaixo descrevem a etapa inicial em memória; as pendências de
persistência ali listadas foram tratadas na etapa anterior. A interface está
conectada; revisão visual, VoiceOver e teste físico no iPhone continuam pendentes.
Fluxo e roteiro de teste: [Acerto Flexível](ACERTO_FLEXIVEL.md#interface-financeira-integrada--29112026).

## Decisão anterior à implementação

Esta etapa cria somente regras TypeScript puras e testes. Não altera despesas,
parcelas, `Grupo`, `calcularResumoFinanceiro`, SQLite ou interface. O histórico
de acertos é um agregado separado, em memória, vinculado a um único `grupoId`.
Não deve ser salvo pelo repositório atual: ele ainda não conhece este contrato.

Hoje `financeiro.ts` calcula saldo de despesas como pago pelo participante menos
consumo e sugere transferências exatas. `repositorio-grupos.ts` guarda cada grupo
em JSON com versão otimista; `restaurar-grupo.ts` reconstrói despesas pelas regras
do domínio. A futura persistência precisa preservar conjuntamente grupo e
histórico, sem descartar este último nem interpretar pagamentos como despesas.

## Modelo e estados

`HistoricoAcertos`: `grupoId`, `versao` e lista ordenada imutável de eventos.
Cada evento tem ID único, ID da operação, autor declarado, instante ISO com fuso,
versão sequencial, grupo e IDs ordenados das despesas consideradas no momento.
Eventos de criação também contêm devedor, credor e valor; propostas de ajuste
incluem motivo. Eventos de decisão referenciam a operação original e não podem
trocar valor ou participantes. IDs e instantes são fornecidos pelo chamador.

| Evento | Estado resultante | Quem pode declarar a ação | Efeito financeiro |
| --- | --- | --- | --- |
| `pagamento_declarado` | `declarado` | Devedor/origem | Nenhum |
| `pagamento_confirmado` | `confirmado` | Credor/destino | Reduz dívida e crédito pelo valor confirmado |
| `recebimento_registrado` | `confirmado` | Credor/destino | Cria operação final e reduz dívida e crédito pelo valor informado |
| `pagamento_recusado` | `recusado` | Credor/destino | Nenhum |
| `pagamento_cancelado` | `cancelado` | Devedor/origem | Nenhum |
| `ajuste_proposto` | `proposto` | Devedor/origem | Nenhum |
| `ajuste_aceito` | `aceito` | Credor/destino | Reduz dívida e crédito como perdão, separado de dinheiro |
| `ajuste_recusado` | `recusado` | Credor/destino | Nenhum |

Somente pagamento declarado e ajuste proposto admitem decisão. Estados finais
não podem ser confirmados/aceitos novamente, cancelados ou revertidos. Uma futura
reversão exigirá evento compensatório e política própria; não apagará o passado.
A projeção de operações permite consultar os estados atuais; os eventos preservam
todas as declarações e decisões, incluindo recusas e cancelamentos.

`recebimento_registrado` usa os campos dos eventos de criação. Origem e destino
identificam o devedor e o credor, e o autor deve ser o mesmo participante do destino.
O evento cria uma operação final em uma única gravação. O histórico diferencia
recebimento informado pelo credor de declaração do devedor seguida de confirmação.
O envelope SQLite v2 inclui o novo tipo na mesma lista de eventos e os históricos
anteriores são reconstruídos com as mesmas regras. Uma versão anterior do app
rejeita a leitura de um grupo que já contém o tipo novo.

**Autoria local não é autenticação.** O núcleo compara o autor informado com o
participante autorizado pela regra, mas qualquer operador do aparelho pode
informar esse ID. Confirmações são declarações manuais de recebimento, não prova
bancária ou verificação de identidade. O aplicativo não movimenta dinheiro.

## Limites e concorrência

- Valor positivo em centavos inteiros seguros; grupo, participantes e IDs válidos.
  Origem e destino diferentes e pertencentes ao mesmo grupo.
- Valor transferível = mínimo entre dívida líquida pendente da origem e crédito
  líquido pendente do destino. Não representa dívida bilateral por despesa.
  Uma rota exata sugerida é uma possibilidade de acerto, não um título permanente.
- Pagamento pode ser parcial ou integral, mas não superior ao transferível.
  O limite é conferido na declaração **e novamente na confirmação**. Declarações
  não reservam saldo; duas declarações podem concorrer e uma delas ficar sem
  saldo para confirmação depois da outra.
- Enquanto existir declaração de pagamento aberta do mesmo devedor para o mesmo
  credor, a interface apresenta primeiro a decisão, e o domínio bloqueia
  um recebimento direto entre os dois. O bloqueio independe do valor. Depois de
  decidir todas as declarações desse par, um recebimento distinto de mesmo
  valor pode ser informado se houver saldo transferível. A conferência é manual.
- **Decisão provisória para revisão de produto:** perdão somente do residual
  transferível completo, entre 1 e 99 centavos. Não permite fragmentar uma dívida
  grande em pequenos perdões. O limite é conferido na proposta e no aceite.
  Não exige pagamento prévio para perdoar uma dívida que já era pequena.
- Proposta vencida por pagamento ou nova despesa não é corrigida automaticamente;
  uma decisão efetiva incompatível é rejeitada. Pode ser recusada e reproposta.
- ID de evento único e ID de operação único no histórico. A decisão usa a mesma
  operação; uma repetição é rejeitada, sem aplicar efeito duas vezes. IDs distintos
  não permitem detectar que duas declarações se referem ao mesmo pagamento real:
  a futura interface precisará orientar isso e manter uma chave de idempotência.
- Cada alteração recebe `versaoEsperada`; a versão é o número de eventos e avança
  uma unidade. Uma cópia desatualizada não pode substituir o histórico atualizado.
  Objetos imutáveis ainda permitem bifurcações em memória; a futura gravação deverá
  comparar a versão em transação no repositório, sem promessa de sincronização.
- Instantes normalizados para UTC e não retroativos em relação aos eventos e às
  despesas consideradas. Empates seguem a ordem dos eventos. Sem relógio interno.

## Saldos e novas despesas sem dupla contagem

Para cada participante:

```text
saldo pendente = saldo original das despesas
               + pagamentos confirmados enviados − pagamentos confirmados recebidos
               + perdão recebido − perdão concedido
```

Saldo positivo significa crédito; negativo significa dívida. Declarações,
propostas, recusas e cancelamentos têm efeito zero. Dinheiro e perdão possuem
contadores separados. A soma dos saldos pendentes continua zero.
Os cálculos intermediários de projeção usam `BigInt` quando necessário e retornam
apenas centavos inteiros seguros. Não há saldo obtido de uma sugestão arredondada.

Cada consulta recalcula a base original das despesas e aplica cada evento efetivo
**uma única vez**, por participante. Não grava um saldo já reduzido como nova base
e não subtrai pagamentos de cada lista nova de sugestões: essas rotas podem mudar.

Os IDs de despesas salvos em cada evento identificam o prefixo do histórico de
despesas usado naquela decisão. Ao conferir o evento, o domínio usa esse prefixo
e os efeitos anteriores; na consulta atual, usa todas as despesas e os efeitos.
Novas despesas podem até inverter a direção do saldo sem invalidar pagamentos
legítimos antigos ou reaplicá-los. Prefixos removidos/reordenados e regressão da
quantidade de despesas entre eventos são rejeitados. As despesas continuam
imutáveis pelos contratos existentes; isso não é uma assinatura criptográfica
contra adulteração por quem controla o aparelho.

Exemplos obrigatórios, com um único devedor e credor:

- Dívida 3333; declaração de 2000: restante 3333. Após confirmação: 1333.
- Dívida 3333; confirmação de 3300: restante 33. Proposta de perdão de 33:
  restante 33. Somente após aceite do credor: zero; dinheiro recebido = 3300,
  perdão = 33.
- Após o primeiro exemplo, uma nova despesa de 500 aumenta a dívida para 1833:
  `3333 + 500 − 2000`, sem alterar o pagamento confirmado.

`sugerirAcertosPendentes` produz transferências exatas a partir dos saldos
pendentes, por ordem de participantes, sem otimização nova. Seu resultado mantém
o contrato `SugestaoTransferencia` e pode ser passado ao motor do Acerto Flexível.
Uma recomendação acima do devido continua sendo apenas proposta: o registro de
pagamento rejeita valores superiores ao saldo transferível.

A Issue #19 acrescenta um [otimizador isolado de sugestões](OTIMIZACAO_TRANSFERENCIAS.md)
que consome estes saldos pendentes. `sugerirAcertosPendentes` permanece inalterado
como alternativa e referência; otimização e arredondamento não criam eventos.

## Revisão necessária antes de persistência e interface

1. Aprovar limite de 99 centavos, perdão integral do residual e quem pode propô-lo.
   Definir os rótulos Pendente/Parcial/Quitado/Quitado com ajuste sobre o recorte
   exibido; não deduzir quitação de uma declaração ou sugestão.
2. Definir como o usuário local informa autoria e confirma recebimento, sem
   prometer autenticação; decidir contestação, correção e reversões por eventos.
3. Escolher onde serializar o agregado com o JSON do grupo. Migrar registros
   antigos para histórico vazio sem mudar parcelas; impedir que leitores antigos
   descartem eventos; avançar versão do formato de modo transacional.
4. Reconstruir e validar eventos ao carregar, manter atomicidade de grupo/histórico
   e comparar a versão esperada na escrita. Testar migração, reabertura, rollback,
   corrupção, duplicidade e concorrência em SQLite real antes de expor o fluxo.
5. Rever custo dos prefixos por evento e escala da reconstrução. IDs de despesas
   pressupõem histórico sem edição; futuras correções exigem política própria.

Esta etapa não faz migração nem gravação de histórico, não altera outras branches
e não abre PR ou realiza merge automaticamente.

## API implementada e exemplo

Os tipos ficam em `app/src/domain/modelos-acertos.ts` e as funções em
`app/src/domain/acertos.ts`; não dependem de React, Expo ou SQLite.

| Função | Contrato |
| --- | --- |
| `criarHistoricoAcertos(grupoId)` | Cria histórico vazio, versão zero. |
| `registrarEventoAcerto(grupo, historico, dados, versaoEsperada)` | Valida e acrescenta um evento, retornando novo histórico imutável. A versão e o prefixo das despesas são derivados do contexto, não informados livremente pelo chamador. |
| `consultarOperacoesAcerto(grupo, historico)` | Valida o histórico e retorna estado, valor, participantes e instantes de criação/última decisão de cada operação, na ordem de criação. |
| `calcularSaldosPendentes(grupo, historico)` | Retorna saldo original, dinheiro enviado/recebido, perdão recebido/concedido e saldo pendente de cada participante. |
| `sugerirAcertosPendentes(grupo, historico)` | Produz sugestões exatas remanescentes, compatíveis com `sugerirPagamentosFlexiveis`. |

Exemplo, supondo que `grupo` já contenha uma dívida de 3333 centavos de `p2`
para `p1`, com despesas anteriores aos instantes abaixo:

```ts
import { criarHistoricoAcertos, registrarEventoAcerto, calcularSaldosPendentes } from '../app/src/domain/acertos.ts';

let historico = criarHistoricoAcertos(grupo.id);
historico = registrarEventoAcerto(grupo, historico, {
  id: 'evento-declaracao', operacaoId: 'pagamento-1',
  tipo: 'pagamento_declarado', autorId: 'p2',
  deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 2000,
  ocorridoEm: '2032-06-15T19:10:00Z',
}, historico.versao);
// Ainda deve 3333: declaração não comprova recebimento.

historico = registrarEventoAcerto(grupo, historico, {
  id: 'evento-confirmacao', operacaoId: 'pagamento-1',
  tipo: 'pagamento_confirmado', autorId: 'p1',
  ocorridoEm: '2032-06-15T19:20:00Z',
}, historico.versao);
const resumo = calcularSaldosPendentes(grupo, historico);
// p1: +1333; p2: -1333. Despesas e parcelas permanecem intactas.
```

Para estudar o código: `lerDadosEvento` valida formato; `analisarHistorico`
reconstrói a sequência; `aplicarEvento` confere autorização, estado e limite;
`projetarSaldos` separa dinheiro de perdão. O registro reutiliza essa validação
e acrescenta um evento, sem sobrescrever os anteriores.

Cada consulta revalida todo o histórico. O custo cresce com eventos, despesas e
participantes; não há cache ou otimização de escala nesta etapa. Essa escolha
favorece clareza e conferência do histórico no volume do MVP.

## Execução

Dentro de `app/`, usando o Node e dependências já existentes:

```powershell
node --test tests/acertos.test.mjs
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
```

Os testes incluem os dois exemplos obrigatórios, confirmações concorrentes,
perdão recusado ou desatualizado, autores não autorizados, duplicidades, estados
finais, versões, imutabilidade, limites seguros, reconstrução de JSON em memória,
novas despesas que alteram rotas/invertem dívida e conservação em 175 combinações.
Reconstruir JSON em teste não significa implementar persistência ou migração.

## Arquivos e resultados reais

- `app/src/domain/modelos-acertos.ts`: tipos de eventos, estados, histórico e saldos pendentes.
- `app/src/domain/acertos.ts`: registro imutável, autorização declarada, validação,
  reconstrução e sugestões exatas remanescentes.
- `app/tests/acertos.test.mjs`: 32 testes novos do núcleo.
- `docs/PAGAMENTOS_E_AJUSTES.md`: proposta prévia, contrato implementado e revisões pendentes.
- `docs/ARQUITETURA.md`: referência para este núcleo em memória.

Validação local em 28/11/2026, Node 26.13.1, dentro de `app/`:

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | **190 testes aprovados, 0 falhas**, incluindo os 32 novos; código de saída 0. |
| `npx.cmd tsc --noEmit` | Sem erros; código de saída 0. |
| `npm.cmd run lint` | Sem erros; código de saída 0. |

O aviso preexistente `MODULE_TYPELESS_PACKAGE_JSON` permanece nos testes, sem
impedir a execução. Não houve alteração de dependências, testes de interface,
execução física no iPhone, gravação de pagamentos ou migração de SQLite.
