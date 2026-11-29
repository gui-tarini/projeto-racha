# Persistência local e integração mobile — Issue #10

**Estado atual — 29/11/2026:** esquema v2 com histórico financeiro da Issue #18.

A Issue #33 acrescenta uma leitura de confirmação após erros de gravação de
acertos ou despesas. O mesmo ID permite conferir a tentativa no SQLite antes
de repetir o envio. [Diagnóstico, recuperação e testes](CONFIABILIDADE_ACOES_FINANCEIRAS.md).

O recebimento registrado diretamente pelo credor é um novo tipo de evento na
lista existente do SQLite v2. Bancos v2 anteriores abrem sem migração. Após
gravar o novo evento, é preciso uma versão do aplicativo que reconheça
`recebimento_registrado` para ler o histórico. [Contrato de pagamentos](PAGAMENTOS_E_AJUSTES.md).
O esquema v1 abaixo é a referência dos bancos antigos. O contrato atual e a
migração estão na seção "Evolução v2"; as seções de entrega da Issue #10 registram
o incremento original.

## Arquitetura

- **Apresentação:** rotas em `app/src/app/`, componentes reutilizáveis em
  `app/src/components/`. Grupos → grupo → sessão → nova despesa; resumo disponível
  pelo grupo e pela sessão. Formulários e mensagens em português, com tema claro.
- **Integração:** `app/src/features/grupos-contexto.tsx` carrega os dados e publica
  mudanças salvas. `GestorGrupos` serializa operações e aplica transformações
  fornecidas pelas telas usando o domínio existente. Não publica uma alteração
  antes de o repositório confirmar a gravação.
- **Domínio:** os módulos da Issue #8 e seus testes foram preservados. Não
  importam React, Expo ou SQLite. Despesas, presenças, saldos e acertos usam as
  funções existentes; telas não executam SQL nem implementam rateios.
- **Dados:** `app/src/data/` concentra o adaptador Expo SQLite, o repositório e
  a reconstrução/validação dos grupos. Foi escolhido `data/` para representar a
  responsabilidade completa de dados, em lugar da pasta `database/` antes sugerida.

IDs são gerados na integração local, sem credenciais ou finalidade criptográfica;
colisões são rejeitadas. Início, entrada, saída, despesa e encerramento recebem
instantes completos do relógio do aparelho no momento da ação. Não há dados do bar
embutidos na aplicação. A cronologia rígida do núcleo continua em vigor; lançamentos
retroativos e edição/exclusão de despesas não fazem parte desta sprint.

## Dependência e compatibilidade

Foi instalado `expo-sqlite ~58.0.18` com `npx.cmd expo install expo-sqlite`, usando
o npm já adotado pelo projeto. A versão corresponde ao catálogo da instalação
Expo SDK 58 e à [documentação versionada oficial](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).
O módulo está incluído no Expo Go; não foram habilitadas extensões nativas extras.
O instalador registrou o plugin padrão no `app.json`.

## Esquema SQLite v1 — formato original

Arquivo `racha.db`, no diretório padrão de bancos do Expo SQLite, dentro dos dados
locais do aplicativo/projeto. Usa WAL. O adaptador reutiliza uma conexão; a abertura
é compartilhada para impedir inicializações concorrentes e pode ser tentada de
novo após falha. A versão do esquema é identificada por `PRAGMA user_version`.

```sql
CREATE TABLE grupos (
  id TEXT PRIMARY KEY NOT NULL,
  versao INTEGER NOT NULL CHECK (versao > 0),
  conteudo TEXT NOT NULL CHECK (json_valid(conteudo))
);
PRAGMA user_version = 1;
```

Cada linha contém a versão completa de um grupo em JSON: nome, participantes,
sessões, intervalos de presença, despesas, consumidores ordenados e parcelas
confirmadas. As relações ficam dentro do mesmo registro; não há relações entre
linhas ou grupos nem necessidade de chaves estrangeiras neste esquema.
Saldos e sugestões são derivados das parcelas validadas, não duplicados no banco.

Esta estrutura foi escolhida porque o domínio já trabalha com um grupo completo
como unidade de alteração. Uma única instrução SQLite grava o conjunto inteiro,
sem risco de persistir a despesa sem suas parcelas ou uma presença pela metade.
Não é necessário criar múltiplas tabelas e reconstruir relacionamentos por joins
para o volume do MVP. Regravar o JSON inteiro e carregar todos os grupos é uma
limitação de escala consciente; normalização e paginação exigirão outra entrega.

## Integridade, concorrência e erros

- A migração inicial cria tabela e versão em uma transação; falhas fazem rollback.
  Reabrir o esquema v1 não recria dados. Versões futuras são rejeitadas sem reset.
- Valores do usuário são passados por parâmetros em `runAsync`; não são
  interpolados em SQL. A gravação de cada grupo é uma instrução atômica.
- Grupos novos usam `INSERT`. Alterações usam `UPDATE ... WHERE id = ? AND versao = ?`.
  A versão só avança se houver correspondência; zero linhas alteradas gera erro,
  evitando sobrescrever silenciosamente um estado desatualizado.
- A interface bloqueia novas gravações enquanto salva, e o gestor também mantém
  uma fila. Formulários mantêm o conteúdo se houver erro. A mensagem é exibida e
  a versão visual permanece a última gravada com sucesso.
- Ao carregar, o JSON é validado e reconstruído por funções do domínio. Entradas,
  saídas e despesas são verificadas em ordem cronológica por sessão. As parcelas
  calculadas para a seleção confirmada precisam coincidir exatamente com as
  armazenadas; divergências são rejeitadas, nunca corrigidas silenciosamente.
- A ordem original de participantes, despesas e intervalos é preservada. O retorno
  mantém objetos e coleções imutáveis, como no núcleo em memória.
- JSON inválido, referências inexistentes, IDs duplicados, datas impossíveis,
  presenças sobrepostas ou parcelas adulteradas fazem o carregamento falhar com
  mensagem e opção de tentar novamente. Nenhum grupo é descartado para permitir
  continuar. Não há recuperação destrutiva automática nem exclusão do banco.

## Valores digitados e seleção de consumidores

`features/valores.ts` transforma texto como `100,50` ou `100.50` em `10050` centavos
pela composição dos dígitos e validação de inteiro seguro. Não usa `parseFloat`
nem multiplica um valor fracionário em reais. Não aceita separadores de milhares,
notação científica, negativos ou mais de duas casas. Zero é aceito pelo domínio.
A exibição também separa os dígitos em reais/centavos sem arredondar dinheiro.

Ao abrir uma nova despesa, a presença fornece a seleção inicial. O usuário pode
alterá-la e precisa selecionar o pagador. A confirmação envia consumidores
explícitos ao domínio, mesmo quando diferem dos presentes ou do pagador.
As listas de despesas exibem as parcelas confirmadas; mudanças posteriores de
presença e nomes não alteram os valores. Resumo e acertos abrangem todo o grupo.

## Como executar e demonstrar

Consulte o [README do aplicativo](../app/README.md) para iniciar no Expo Go, executar
as verificações e reproduzir o bar. Para verificar persistência no aparelho:

1. Registre o cenário, aguarde terminar cada indicação de salvamento e confira
   despesas, parcelas e resumo.
2. Volte aos grupos e renomeie um participante; confira que os valores não mudaram.
3. Encerre o Expo Go pelo seletor de aplicativos do iPhone.
4. Abra novamente **o mesmo projeto**, no mesmo aparelho, com o Metro disponível.
5. Confira os grupos, a sessão, o histórico de presença, os nomes atualizados,
   ambas as despesas, os consumidores originais e os saldos.
6. Repita após encerrar a sessão (sem precisar marcar saídas); consulte-a no histórico.

Os dados são locais. Desinstalar o Expo Go/aplicativo ou apagar seus dados pode
remover o banco. Não há sincronização, exportação, backup ou recuperação entre
aparelhos. Mantenha o mesmo projeto Expo durante a demonstração.

## Validação e limites do ambiente

Os testes de persistência usam **SQLite real do Node**, com o mesmo repositório e
as mesmas instruções SQL, sem importar o módulo nativo Expo. Incluem um arquivo
temporário fechado e reaberto, reconstrução de dados, migração/rollback, conflito
de versão, parâmetros SQL, corrupção e preservação financeira.
Os testes do gestor exercitam o fluxo do bar passando pela integração e pelo
repositório, inclusive filas e erros de gravação. Não simulam toques ou teclado.

A geração do bundle iOS verifica a resolução dos módulos e a compilação JavaScript/
Hermes; não executa UIKit, o bridge SQLite nem a interface em um aparelho. A
verificação física no Expo Go do iPhone continua sendo uma etapa manual necessária.
Não foi realizado teste em iPhone neste ambiente Windows. A versão web mostra uma
mensagem para usar o Expo Go; SQLite web/HTTP headers/WASM não fazem parte do MVP.

A pendência de segurança da Issue #5 permanece fora desta alteração. Não foi
executado `npm audit fix --force`.

Resultados locais da Sprint 3: **74 testes aprovados**, `tsc --noEmit`, lint e
`expo install --check` aprovados. Metro iniciou e o bundle iOS foi gerado.
As primeiras verificações identificaram tipos de rotas ainda não regenerados e
uma atualização síncrona em efeito React; ambos foram corrigidos. As consultas
de compatibilidade exigiram liberar o acesso à rede do ambiente e então passaram.

## Arquivos da entrega

Criados:

- `app/src/app/grupos/[grupoId]/index.tsx`
- `app/src/app/grupos/[grupoId]/resumo.tsx`
- `app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx`
- `app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/despesa.tsx`
- `app/src/components/mobile.tsx`
- `app/src/components/editar-nome.tsx`
- `app/src/components/lista-despesas.tsx`
- `app/src/data/sqlite.ts`
- `app/src/data/sqlite.web.ts`
- `app/src/data/repositorio-grupos.ts`
- `app/src/data/restaurar-grupo.ts`
- `app/src/features/gestor-grupos.ts`
- `app/src/features/grupos-contexto.tsx`
- `app/src/features/identificadores.ts`
- `app/src/features/use-acao.ts`
- `app/src/features/valores.ts`
- `app/tests/fixtures/sqlite-node.mjs`
- `app/tests/persistencia.test.mjs`
- `app/tests/gestor-grupos.test.mjs`
- `app/tests/valores.test.mjs`
- `docs/PERSISTENCIA_LOCAL.md`

Modificados:

- `app/src/app/_layout.tsx`
- `app/src/app/index.tsx`
- `app/app.json`
- `app/package.json`
- `app/package-lock.json`
- `app/README.md`
- `docs/ARQUITETURA.md`
- `docs/CENARIO_BAR.md`
- `docs/NUCLEO_MODULAR.md`

Os módulos de domínio e os testes anteriores não foram alterados. Artefatos
gerados para validação ficaram em `.expo/`, já ignorado pelo Git.

## Evolução v2 — persistência financeira da Issue #18

Mantém `racha.db` e a tabela `grupos(id, versao, conteudo)`. O JSON em `conteudo`
agora é um envelope com `formato: 2`, `grupo` e `historico`. `Grupo` continua sem
pagamentos: despesas, parcelas e cotas pertencem ao grupo; eventos pertencem a
`HistoricoAcertos`. Saldos e operações são projeções, não valores gravados como
nova base. Não há tabelas relacionadas que possam ficar órfãs.

### Migração e compatibilidade

Na abertura, uma transação lê `PRAGMA user_version`. Banco vazio cria a tabela;
banco v1 valida cada grupo e envolve seu JSON original em formato 2 com histórico
vazio. IDs, ordem das linhas, versões, despesas e parcelas não são recalculados
ou substituídos na migração. Campos opcionais ausentes continuam ausentes no JSON
migrado; a reconstrução usual do domínio mantém sua compatibilidade semântica.

Só depois de converter todos os registros são criados os gatilhos de proteção e
gravado `user_version = 2`. Corrupção ou falha faz rollback de toda a migração,
inclusive registros já convertidos. Não se exclui banco nem se exige reinstalação.
Reabrir v2 não migra outra vez; versões posteriores a 2 são rejeitadas.

Versões antigas do app recusam o `user_version` novo ao abrir. Um escritor antigo
que já tivesse aberto v1 também não consegue sobrescrever o envelope: gatilhos
de `INSERT`/`UPDATE` rejeitam JSON sem formato 2 e identificações incompatíveis.
Não há suporte a downgrade; para recuperar dados corrompidos é necessária uma
investigação que preserve o arquivo, sem limpeza automática.

### Atomicidade, versões e validação

- `RegistroGrupo` contém `grupo`, `historico` e `versao`. Essa revisão do registro
  avança tanto para novas despesas/alterações do grupo quanto para eventos.
  `historico.versao` é outra coisa: a quantidade de eventos, conferida pelo domínio.
- `salvar(grupo, versaoEsperada)` preserva o histórico carregado dentro da
  transação; não recebe um histórico arbitrário que possa apagá-lo. Novos grupos
  começam com histórico vazio.
- `registrarAcerto(grupoId, dados, versaoEsperada)` lê a revisão atual, reconstrói
  o agregado, aplica `registrarEventoAcerto` e grava grupo e histórico juntos.
  O `UPDATE` também compara a revisão esperada; escritor desatualizado é rejeitado.
- `restaurarRegistro` usa `restaurarGrupo` e `restaurarHistoricoAcertos`. Esta última
  reutiliza a validação existente de eventos, prefixos, autores declarados, estados,
  IDs, limites e conservação. Histórico inválido impede carregar; nunca vira vazio
  por fallback. Os objetos recuperados são independentes e imutáveis.
- Com eventos existentes, salvar grupo exige preservar o prefixo completo das
  despesas antigas, inclusive valores e parcelas. Apenas acrescentar despesas é
  permitido nesse histórico; remoção, reordenação ou edição exige política futura.
- O repositório serializa suas operações; o gestor também mantém a fila existente.
  Instâncias/conexões diferentes são protegidas pela transação e revisão. Conflitos
  ou banco ocupado resultam em erro, sem retry cego nem promessa de sincronização.
- No Expo, `withExclusiveTransactionAsync` fornece a conexão usada por **todas**
  as consultas da transação. A conexão comum continua usada para a leitura da lista.
  Essa escolha evita que consultas externas entrem por acaso numa transação comum,
  conforme a [documentação do SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#withexclusivetransactionasynctask).
  O agregado único não depende de `PRAGMA foreign_keys` em conexões distintas.
- O gestor e o contexto publicam mudanças apenas depois da resolução da gravação,
  incluindo o commit da transação. Falha após `UPDATE` ou ao finalizar a transação
  preserva o estado anterior. A fila continua utilizável após o erro.

### Exclusão

Não foi criada API nem interface de exclusão. Um gatilho bloqueia `DELETE` de
grupos que tenham qualquer evento, inclusive recusado/cancelado: a trilha continua
relevante. Sem eventos, o repositório também não expõe exclusão nesta etapa. Uma
política futura de exclusão/arquivamento precisará tratar despesas e histórico
conjuntamente. Os gatilhos protegem operações comuns e versões antigas, não são
segurança contra quem controla o arquivo SQLite e pode remover essas proteções.

### Integração com as telas

`GestorGrupos.carregar()` recupera os históricos junto com os grupos. No
`useGrupos()`, as novas funções são:

```ts
const { consultarAcertos, registrarAcerto } = useGrupos();
const { historico, operacoes, saldosPendentes } = consultarAcertos(grupoId);
await registrarAcerto(grupoId, dadosEvento);
```

Consultar é síncrono após o carregamento e retorna uma projeção imutável.
Registrar usa `salvando` e a proteção contra toque duplo do contexto. Depois do
sucesso, o contexto publica uma nova lista e seus consumidores renderizam com
o histórico atualizado. Recarregar durante gravação é ignorado para não trocar
o gestor no meio da operação. Erros de gravação são propagados ao chamador, que
deverá usar o tratamento de ação já existente na UI.

Os sete tipos de `DadosEventoAcerto` cobrem declaração, confirmação, recusa,
cancelamento, proposta de ajuste e aceite/recusa de ajuste. IDs de evento/operação,
autor declarado e instante são fornecidos pelo chamador; prefixos e versões são
derivados, não informados pela tela. Usar `dadosEvento.tipo` não pula as autorizações
do domínio. Somente o recebedor declara confirmação/recusa; somente o devedor
cancela declaração pendente; somente o credor aceita/recusa perdão.

Na etapa visual seguinte, agora implementada, o contexto publica `historicos`
junto com `grupos` em um único estado React. O resumo usa esse histórico nos
formulários, confirmações, ajustes, estados e lista de eventos. Início/Grupos e
Acertos leem os mesmos saldos pendentes; não deduzem quitação de uma declaração.
Otimização e arredondamento continuam apenas como sugestões.

O recorte de despesas de uma sessão permanece original, com rótulo explícito e
link para o saldo pendente do grupo. Não se distribuem pagamentos do grupo entre
sessões sem uma regra aprovada. Compartilhar uma sessão inclui a referência
original identificada e as pendências atuais do grupo. Não houve nova migração
ou alteração do formato v2 nesta etapa visual.

### Limitações

Confirmação local é declaração manual, sem autenticação nem prova de pagamento.
O limite de perdão permanece 99 centavos e exige aceite explícito do credor.
Estados finais não têm reversão. IDs distintos não detectam duas declarações do
mesmo pagamento real. A UI futura deverá manter os IDs numa tentativa de repetição
e orientar consulta ao histórico antes de declarar novamente.

O JSON inteiro é regravado e cada consulta revalida o histórico; custo cresce com
despesas e eventos. Não há backend, sincronização, Pix, novas dependências ou
alterações dos algoritmos #17/#19. A validação usa SQLite real do Node; teste
físico de migração e reabertura no iPhone continua pendente.

### Resultados desta etapa — 29/11/2026

Windows, Node v26.13.1, dependências existentes, comandos dentro de `app/`:

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | 258 testes aprovados, zero falhas; 25 casos novos em `persistencia-acertos.test.mjs` |
| `npx.cmd tsc --noEmit` | Aprovado; a primeira checagem apontou assinatura incompatível do adaptador Expo, corrigida antes da validação final |
| `npm.cmd run lint` | Aprovado; executa o `expo lint` já configurado |
| `npx.cmd expo export --platform ios --output-dir .expo/validacao-persistencia-acertos` | Bundle iOS gerado, 1735 módulos; saída ignorada pelo Git |
| `git diff --check` e conferência de escopo | Aprovados; rotas, UI, tokens, assets, dependências, cálculo original e algoritmos #17/#19 inalterados nesta etapa |

Os testes novos usam SQLite real, incluindo arquivos fechados/reabertos e duas
conexões. Cobrem criação vazia, migração com preservação, rollback na migração,
pagamentos parciais/integrais/declarados/confirmados/recusados/cancelados,
ajustes propostos/aceitos/recusados, duplicidades, revisões antigas, falha após
UPDATE/finalização da transação, nova despesa após pagamento, operações distintas,
valores inválidos, corrupção recuperada, conservação e exclusão vinculada.
Os testes de persistência anteriores foram ajustados para considerar v3 uma versão
futura e para inserir corrupção sem violar antes o novo gatilho estrutural.

O aviso existente `MODULE_TYPELESS_PACKAGE_JSON` permanece nos testes, assim como
`NO_COLOR` no Metro. Não impediram a execução. Empacotamento iOS não substitui
teste físico do adaptador nativo, da migração e da reabertura no dispositivo.

### Arquivos desta etapa

Criados:

- `app/src/data/registro-financeiro.ts`
- `app/tests/persistencia-acertos.test.mjs`

Modificados:

- `app/src/data/repositorio-grupos.ts`
- `app/src/data/sqlite.ts`
- `app/src/domain/acertos.ts` (somente entrada de reconstrução reutilizando as regras)
- `app/src/features/gestor-grupos.ts`
- `app/src/features/grupos-contexto.tsx`
- `app/tests/fixtures/sqlite-node.mjs`
- `app/tests/persistencia.test.mjs`
- `app/tests/gestor-grupos.test.mjs`
- `docs/ARQUITETURA.md`
- `docs/PAGAMENTOS_E_AJUSTES.md`
- `docs/PERSISTENCIA_LOCAL.md`
- `docs/ACERTO_FLEXIVEL.md`
- `docs/OTIMIZACAO_TRANSFERENCIAS.md`
- `CHANGELOG.md`

Trabalho exclusivo em `feat/integracao-acerto-flexivel`, sem commit, push,
merge ou fechamento de Issues. A etapa anterior já estava registrada no commit
`68acb1e` ao iniciar este trabalho; suas alterações não foram refeitas.
