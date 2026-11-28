# Persistência local e integração mobile — Issue #10

## Arquitetura

- **Apresentação:** rotas em `app/src/app/`, componentes reutilizáveis em
  `app/src/components/`. Grupos → grupo → sessão → nova despesa; resumo disponível
  pelo grupo e pela sessão. Formulários e mensagens em português, com tema claro.
- **Integração:** `app/src/features/grupos-contexto.tsx` carrega os dados e publica
  mudanças salvas. `GestorGrupos` serializa operações e aplica transformações
  fornecidas pelas telas usando o domínio existente. Não publica uma alteração
  antes de o repositório confirmar a gravação.
- **Domínio:** os módulos não importam React, Expo ou SQLite. A Issue #14
  evoluiu os contratos de despesas para modalidades igualitária e percentual,
  preservando os motores e os testes anteriores. Telas não executam SQL nem
  implementam rateios.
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

## Esquema SQLite v2 — Issue #14, fase 2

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
PRAGMA user_version = 2;
```

Cada linha contém a versão completa de um grupo em JSON: nome, participantes,
sessões, intervalos de presença, despesas, consumidores ordenados e parcelas
confirmadas. As relações ficam dentro do mesmo registro; não há relações entre
linhas ou grupos nem necessidade de chaves estrangeiras neste esquema.
Saldos e sugestões são derivados das parcelas validadas, não duplicados no banco.

A versão 2 mantém a mesma tabela e acrescenta `rateio` ao JSON das despesas:
modalidade igualitária ou percentual; nesta última, inclui os IDs e pesos em
pontos-base na ordem confirmada. O domínio valida os dois motores e compara
as parcelas armazenadas com o cálculo da modalidade registrada.

A abertura de um banco v1 avança apenas `user_version` para 2 em uma transação,
sem atualizar linhas, parcelas ou versões de gravação. Despesas antigas sem
`rateio` são interpretadas como igualitárias em memória; a configuração explícita
só é gravada no próximo salvamento normal do grupo. Bancos novos são criados
diretamente em v2. A mudança de versão impede leitores antigos (que aceitam
somente v1) de ignorar os percentuais e perder a configuração ao salvar.
Não há downgrade automático. Estratégia completa e exemplos:
[Rateio percentual](RATEIO_PERCENTUAL.md#compatibilidade-e-versão-do-banco).

Esta estrutura foi escolhida porque o domínio já trabalha com um grupo completo
como unidade de alteração. Uma única instrução SQLite grava o conjunto inteiro,
sem risco de persistir a despesa sem suas parcelas ou uma presença pela metade.
Não é necessário criar múltiplas tabelas e reconstruir relacionamentos por joins
para o volume do MVP. Regravar o JSON inteiro e carregar todos os grupos é uma
limitação de escala consciente; normalização e paginação exigirão outra entrega.

## Integridade, concorrência e erros

- A criação inicial e a migração v1 → v2 são transacionais; falhas fazem rollback.
  Reabrir o esquema v2 não recria dados. Versões superiores a 2 são rejeitadas sem reset.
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
6. Repita após registrar todas as saídas e encerrar a sessão; consulte-a no histórico.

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

Na entrega da Issue #10, os módulos de domínio e os testes anteriores não foram
alterados. A fase 2 da Issue #14 evolui os contratos e acrescenta os testes
descritos em [Rateio percentual](RATEIO_PERCENTUAL.md). Artefatos gerados para
validação ficam em `.expo/`, já ignorado pelo Git.
