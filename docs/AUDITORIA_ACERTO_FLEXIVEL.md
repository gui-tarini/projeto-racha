# Auditoria das Issues #17, #18 e #19

**29/11/2026 · Recomendação: validar os ajustes no iPhone antes do merge.** A suíte atual passou nas verificações de domínio, interface e persistência no Windows. A validação física desta revisão deve cobrir o fluxo novo, a reabertura do banco pelo Expo e a responsividade com histórico longo.

## Reteste após os ajustes de UX

Os testes manuais relatados pela equipe identificaram duas lacunas na versão auditada. O seletor aparecia sem economia e o credor dependia de uma declaração anterior. As correções abaixo estão na cópia de trabalho da `feat/integracao-acerto-flexivel`, a partir de `c7268a4`. As seções seguintes conservam as evidências da auditoria anterior.

| Verificação | Resultado automatizado |
| --- | --- |
| Planos com redução, empate e saldo zerado | Aprovado. O seletor só aparece com ganho, mostra a economia e abre no plano atual. O cenário cruzado reduz de três para duas transferências. |
| Perda de vantagem após pagamento ou despesa | Aprovado. Volta ao plano atual, preserva Exato/Leve e só registra a operação que motivou a mudança. |
| Dois fluxos de pagamento | Aprovado. Em R$ 50,00, o credor registra R$ 30,00 e depois os R$ 20,00 restantes. No fluxo do devedor, a confirmação da declaração de R$ 30,00 deixa R$ 20,00. |
| Declaração aberta e duplicidade | Aprovado. A decisão aparece antes das transferências. O banco rejeita o recebimento direto enquanto o par tiver declaração pendente. Após a decisão, operações distintas podem ter o mesmo valor. IDs repetidos e nova decisão de operação final são rejeitados. |
| Identidade, saldo e falhas | Aprovado. A autoria deve ser a do credor para o novo evento. Excesso, zero, negativo e centavo fracionário são rejeitados. O rollback preserva o saldo e a revisão. Uma nova despesa recalcula a pendência. |
| Compatibilidade e reabertura | Aprovado no SQLite do Node. O envelope v2 recebe o novo evento e preserva os eventos anteriores e as despesas. Fechar e reabrir o arquivo mantém saldo e autoria. |
| Driver Expo, VoiceOver, inspeção visual e tempo no iPhone | Pendente para esta revisão. A exportação iOS gera o bundle. |

Em `app/`, `npm.cmd test` passou com **292 testes, 0 falhas e 0 ignorados**, incluindo 10 casos novos. `npx.cmd tsc --noEmit` e `npm.cmd run lint` saíram com código 0. `npx.cmd expo export --platform ios --output-dir .expo/validacao-recebimento-credor` gerou bytecode Hermes com 1.739 módulos. Os testes das telas substituem as APIs nativas e usam SQLite real no Node.

### Roteiro adicional no iPhone

Abra **Quem é você?** no Início e escolha seu nome uma vez. Em dois grupos
com o mesmo nome cadastrado, confira os saldos pessoais em Grupos e Acertos
e as ações disponíveis nos resumos. Feche e reabra o aplicativo para conferir
a seleção. O teste de interface cobre a seleção em dois grupos com IDs locais
diferentes. A suíte final passou com 297 testes, TypeScript, lint e exportação
iOS em `.expo/validacao-identidade-global`.

1. Em um grupo de teste, lance R$ 50,00 pagos por Ana e consumidos apenas por Beto. Escolha Ana em **Quem é você?**. Em **Já recebi**, digite R$ 30,00, confira os dois nomes e o saldo de R$ 50,00 para R$ 20,00, e confirme. Verifique o valor nas abas. Feche e reabra o app, confira a autoria no histórico e registre os R$ 20,00 restantes.
2. Repita a dívida em outro grupo. Como Beto, declare R$ 30,00. Como Ana, confira que a decisão aparece antes das sugestões e que **Já recebi** abre a confirmação da declaração. Confirme e verifique R$ 20,00 pendentes e os dois eventos no histórico.
3. Use o caso de quatro pessoas do roteiro original. Alterne Exato/Leve e confirme a economia de uma transferência. Escolha Davi, abra **Menos transferências** e registre o recebimento integral de R$ 20,00 de Ana. O seletor deve sumir e o resumo deve mostrar as transferências restantes do plano atual.
4. Repita a revisão e a confirmação com VoiceOver e texto ampliado. Confira o campo, o valor, a ordem de leitura e o retorno ao resumo após salvar. Em grupo com muitas despesas e eventos, observe a abertura da tela e a troca de plano.

A identidade e a conferência de pagamentos continuam sendo manuais. O app protege contra reutilização do mesmo evento e bloqueia o caminho direto quando existe declaração aberta do par. Registros com IDs distintos dependem da conferência no histórico para evitar registrar de novo um recebimento real. O leitor antigo rejeita o evento novo após sua primeira gravação, embora ambos usem o esquema SQLite v2.

### Arquivos dos ajustes de UX

- Tela `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`, componentes `app/src/components/pagamento-acerto.tsx` e `app/src/components/historico-acertos.tsx`.
- Contrato e projeção em `app/src/domain/modelos-acertos.ts`, `app/src/domain/acertos.ts` e `app/src/features/acertos-apresentacao.ts`.
- Testes em `app/tests/acertos-telas.test.mjs` e `app/tests/persistencia-acertos.test.mjs`.
- Documentação em `CHANGELOG.md`, `docs/ACERTO_FLEXIVEL.md`, `docs/ARQUITETURA.md`, `docs/AUDITORIA_ACERTO_FLEXIVEL.md`, `docs/OTIMIZACAO_TRANSFERENCIAS.md`, `docs/PAGAMENTOS_E_AJUSTES.md` e `docs/PERSISTENCIA_LOCAL.md`.

## Referências e comparação com a main

| Referência local | Revisão | Uso |
| --- | --- | --- |
| `main` | `3bab0a7` | Fluxos, arquitetura e identidade visual |
| `feat/acerto-flexivel` | `5b3b0ec` | Origem dos motores de arredondamento, eventos e otimização |
| `feat/integracao-acerto-flexivel` | `6a0dcbf` + alterações desta auditoria | Implementação examinada |

Na raiz, `git diff --name-status main HEAD` mostra os 42 arquivos da integração já commitada. `git diff --name-status --diff-filter=ADR main -- app/src/app` retorna vazio. Todos os 14 caminhos de tela e layout da árvore da `main` continuam presentes. As três abas são Início, Grupos e Acertos. A pilha de grupos e as folhas de criação, despesa, identificação e encerramento mantêm os mesmos pontos de entrada. Cinco telas passaram a consumir ou explicar o histórico financeiro. Dependências, tokens da marca, motor de despesas e rateio vieram da `main`. O motor Leve e o otimizador correspondem aos arquivos da branch de origem.

O gasto total da sessão e a divisão entre consumidores continuam sendo o retrato da despesa. O pagamento pertence ao grupo. Por isso, uma sessão de R$ 33,33 pode continuar mostrando esse gasto enquanto o resumo indica R$ 13,33 pendentes. O compartilhamento da sessão identifica os dois recortes. A seleção de plano, a expansão do saldo individual e a declaração manual são mudanças intencionais.

## Achados

| Gravidade | Local | Como reproduzir e causa | Correção e evidência |
| --- | --- | --- | --- |
| Média | `components/decisao-acerto.tsx` | Abrir a revisão de perdão de R$ 0,33 e acrescentar R$ 0,40 à dívida. O botão de confirmação continuava ativo para o novo valor porque a revisão guardava só os IDs. | A revisão guarda o valor escolhido. A nova quantia de R$ 0,73 exige abrir outra revisão. Nenhum perdão se efetiva antes do aceite do credor. Teste “revisão do perdão” falhou antes e passou depois. |
| Média | `app/(abas)/acertos.tsx` | Declarar R$ 20,00 e zerar o saldo com uma despesa em sentido contrário. A aba mostrava “Acertado”, “Nada pendente” e uma decisão aguardando ao mesmo tempo. | A aba informa saldo zerado e destaca os registros aguardando decisão. O histórico e a quantia permanecem corretos. Teste “saldo zerado com declaração aberta” falhou antes e passou depois. |
| Média | `data/repositorio-grupos.ts`, abertura do banco | Um banco com linhas v1 válidas e `user_version = -1` era tratado como v1 e convertido para v2. O código distinguia versões futuras, mas deixava a negativa entrar no caminho de migração. | A abertura rejeita a versão inválida antes da escrita. Teste em SQLite real confirmou metadados e linhas intactos. Falhou antes e passou depois. |
| Baixa, visual | `grupos/[grupoId]/resumo.tsx`, saldo por pessoa | A troca da linha da `main` por um cabeçalho expansível retirou o avatar e seu selo visual `+N`. A contagem ainda existia no texto. | O resumo usa o avatar original com a quantidade histórica de acompanhantes. Nome, valor e descrição continuam acessíveis e os detalhes continuam expansíveis. Teste “saldo individual preserva o avatar” falhou antes e passou depois. |
| Média, desempenho | `components/historico-acertos.tsx` | Com o histórico recolhido, a tela reconstruía os eventos e formatava as datas de todas as linhas antes de decidir se seriam exibidas. | Os detalhes são montados ao expandir. O contador continua visível. Os testes de consulta e de acesso pela aba Acertos passam. O custo da leitura inicial do grupo ainda precisa de medição no iPhone. |

## Matriz de aceitação

Os números entre parênteses são os critérios na descrição original de cada Issue. Os caminhos de implementação abaixo partem de `app/src/`. Os arquivos de teste partem de `app/tests/` e têm sufixo `.test.mjs`. “Aprovado” indica o alcance da evidência da linha.

| Requisito | Issue | Arquivo responsável | Verificação | Resultado | Pendência |
| --- | --- | --- | --- | --- | --- |
| Mesmas rotas, abas, pilhas e destinos de retorno | Base | `app/_layout.tsx`, `app/(abas)/_layout.tsx`, `app/(abas)/grupos/_layout.tsx` | Diff das árvores, `acertos-telas`, export iOS | Aprovado | Gestos nativos abaixo |
| Criar grupo, cadastrar pessoas e acompanhantes, iniciar e encerrar sessão | Base | `app/novo-role.tsx`, `app/encerrar.tsx`, `domain/grupos.ts`, `domain/sessoes.ts` | Diff, `grupos`, `sessoes`, `gestor-grupos`, `rasgo` | Aprovado | Gesto no aparelho |
| Entrada, saída, retorno, sugestão de presentes e seleção explícita de consumo | Base | `domain/sessoes.ts`, `domain/despesas.ts` | `sessoes`, `despesas`, `cenario-bar` | Aprovado | — |
| Registrar despesas e ratear por cotas com centavos residuais determinísticos | Base, #17 (1–2) | `app/despesa.tsx`, `domain/financeiro.ts`, `domain/rateio-igualitario.ts` | Diff, `cotas`, `rateio-igualitario`, `cenario-bar` | Aprovado | — |
| Consultar sessões encerradas e buscar por pessoa, grupo ou rolê | Base | `app/(abas)/grupos/historico.tsx`, `features/roles.ts` | Diff, `roles`, `gestor-grupos` | Aprovado | — |
| Identificação local explícita por grupo, sem compensação entre grupos | Base, #18 (3) | `app/quem-sou.tsx`, `features/quem-sou.ts`, `grupos/[grupoId]/resumo.tsx` nas abas | `quem-sou`, `acertos-apresentacao`, `acertos-telas` | Aprovado | Persistência da preferência no aparelho |
| Componentes da marca, avatar, ícones, estados selecionado/ocupado, acessibilidade declarada | Base, #17 (5), #19 (5) | `constants/racha.ts`, `ui/acao.tsx`, `ui/segmentado.tsx`, `components/comanda-expansivel.tsx` | Diff, `contraste`, `botao`, `acertos-telas` | Aprovado | Geometria e leitura real abaixo |
| Exato e R$ 100,00 entre três pessoas, com R$ 0,33 explícito por devedor no Leve | #17 (1–2) | `domain/financeiro.ts`, `domain/acerto-flexivel.ts`, `ui/recibo.tsx` | `acerto-flexivel`, caso “R$ 100 entre três pessoas” | Aprovado | — |
| R$ 33,49 desce, R$ 33,50 sobe, R$ 0,01 e R$ 0,49 permanecem exatos, R$ 0,50 sugere R$ 1,00, overflow volta ao exato | #17 (3) | `domain/acerto-flexivel.ts` | `acerto-flexivel`, fronteiras e limites seguros | Aprovado | — |
| Pendência e excedente explícitos, compartilhamento no modo escolhido e seleção sem gravação | #17 (3–4), #19 (2) | `ui/recibo.tsx`, `features/comanda.ts`, resumo do grupo | `acerto-flexivel`, `integracao-acerto-flexivel`, `acertos-telas` | Aprovado | Folha nativa abaixo |
| Editar, revisar e declarar R$ 20,00 em dívida de R$ 33,33. Só a confirmação reduz para R$ 13,33 | #18 (1, 3) | `components/pagamento-acerto.tsx`, `components/decisao-acerto.tsx`, `domain/acertos.ts` | `acertos-telas`, `persistencia-acertos` | Aprovado | — |
| Consultar declaração, recusar pelo credor, cancelar pelo devedor. Uma decisão final impede nova baixa | #18 (3–4) | `domain/acertos.ts`, `components/decisao-acerto.tsx` | `acertos`, `acertos-telas`, `persistencia-acertos` | Aprovado | — |
| R$ 33,00 confirmados deixam R$ 0,33. Proposta e recusa conservam a diferença. Só o aceite leva a Quitado com ajuste | #18 (2, 4), #19 (2) | `domain/acertos.ts`, `features/acertos-apresentacao.ts`, `components/decisao-acerto.tsx` | `acertos-apresentacao`, `acertos-telas`, `persistencia-acertos` | Aprovado | — |
| Saldos por pessoa conservados, nova despesa pode inverter a direção, confirmação antiga aplicada uma vez | #18 (4–5), #19 (1, 3) | `domain/acertos.ts`, `domain/otimizacao-transferencias.ts` | `integracao-acerto-flexivel`, `otimizacao-transferencias`, `persistencia-acertos` | Aprovado | — |
| Estados e trilha com autor local, valor, motivo de ajuste e data. Saldo zero pode coexistir com decisão aberta | #18 (2–4) | `features/acertos-apresentacao.ts`, `components/historico-acertos.tsx`, `app/(abas)/acertos.tsx` | `acertos-apresentacao`, `acertos-telas` | Aprovado | — |
| Consistência entre Início, Grupos, Acertos, resumo e compartilhamento da sessão | #17 (4), #18 (4), #19 (3) | `features/painel.ts`, `features/quem-sou.ts`, `features/comanda.ts` | `acertos-apresentacao`, `acertos-telas` após confirmação e nova despesa | Aprovado | — |
| SQLite novo, migração v1, ordem, cotas, parcelas e versões preservadas, reabertura em arquivo | #18 (5) | `data/repositorio-grupos.ts`, `data/registro-financeiro.ts` | `persistencia`, `persistencia-acertos` | Aprovado | Driver Expo e reinício físico abaixo |
| Corrupção, referência cruzada, versão inválida/futura, duplicidade, concorrência e falha antes de concluir a escrita | #18 (3–5) | `data/repositorio-grupos.ts`, `data/restaurar-grupo.ts`, `features/gestor-grupos.ts` | `persistencia-acertos`, `persistencia`, `gestor-grupos`, `acertos-telas` | Aprovado | — |
| Plano conserva cada centavo, reduz de três para duas, usa saldos confirmados antes do arredondamento | #19 (1–4) | `domain/otimizacao-transferencias.ts` | `otimizacao-transferencias`, `integracao-acerto-flexivel`, `acertos-telas` e benchmark | Aprovado | — |
| Determinismo, teto de 16 ativos, alternativa para grupos maiores, prova de ótimo apenas quando justificada | #19 (4–5) | `domain/otimizacao-transferencias.ts` | `otimizacao-transferencias`, comparação com enumeração independente em 297 casos e cenário com 10.000 ativos | Aprovado | — |
| Testes, tipos, lint, bundle iOS e documentação | #17 (5), #18 (6), #19 (6) | `app/package.json`, `app/scripts/benchmark-transferencias.mjs`, documentos das Issues | Comandos abaixo | Aprovado | — |
| Reabrir o aplicativo no iPhone, recuperar a preferência e o histórico local via expo-sqlite | #18 (5–6) | `data/sqlite.ts`, `data/preferencias.ts` | Roteiro físico, passos 3–6 | Não verificado | iPhone com Expo SDK 58 |
| Navegação nativa, VoiceOver, texto ampliado, teclado, compartilhamento e responsividade no aparelho | Base, #17 (5), #18 (6), #19 (5) | Telas em `app/(abas)` e componentes de UI | Roteiro físico abaixo | Não verificado | Registrar modelo, iOS e resultados |

## Validação executada

Windows, Node 26.13.1, SQLite 3.54.1 do Node, Expo SDK 58. Comandos executados em `app/`.

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | 282 aprovados, 0 falhas, 0 ignorados. Quatro novos casos reproduziram os defeitos antes das correções. |
| `node --test tests/persistencia.test.mjs tests/persistencia-acertos.test.mjs` | 32 aprovados, já incluídos nos 282. |
| `npx.cmd tsc --noEmit` | Código de saída 0. |
| `npm.cmd run lint` | Expo lint, código de saída 0. |
| `npx.cmd expo export --platform ios --output-dir .expo/auditoria-acertos-ios` | Bundle Hermes de 4,2 MB, 1.739 módulos e 24 assets. |
| `node scripts/benchmark-transferencias.mjs` | Resultados na tabela de desempenho abaixo. |

O SQLite real foi executado com bancos de teste em memória e arquivos temporários. As asserções comparam grupos, parcelas e saldos antes e depois da migração, fecham e reabrem um arquivo e usam duas conexões contra o mesmo arquivo. Falhas injetadas depois de um UPDATE e na conclusão da transação preservam a versão anterior. O gestor só publica o estado após a escrita concluída. Referências de participantes, grupo, operação e prefixo de despesas são validadas na reconstrução do agregado JSON. Dados inválidos continuam disponíveis para diagnóstico.

O teste de interface executa os handlers das telas com SQLite real e substitui hooks de renderização, componentes nativos, navegação e compartilhamento. O export produz bytecode para iOS. Instalação, assinatura, folha de compartilhamento e apresentação do teclado no aparelho não foram executadas. O aviso sobre tipo de módulo do Node e o aviso de cor do Metro não provocaram falhas.

## Desempenho e riscos de integração

O plano de referência usa a ordem de cadastro. No caso com saldos −R$ 20, −R$ 30, +R$ 30 e +R$ 20, a referência produz três transferências. O plano otimizado produz duas, de R$ 20 e R$ 30, que zeram os quatro saldos. O teste confirma que o plano de referência coincide com `sugerirAcertosPendentes`.

Até 16 ativos, a programação dinâmica examina até 65.535 subconjuntos não vazios e usa 640 KiB de tabelas. Acima disso, o modo automático usa a heurística e só troca o plano de referência quando reduz transferências. A heurística pode perder para o ótimo. O indicador de ótimo só é verdadeiro com busca exata ou quando a quantidade atinge um limite inferior demonstrável. O texto na tela fala da contagem obtida.

| Caso | Transferências de referência → automáticas | Método automático | Mediana do núcleo no Node |
| --- | --- | --- | --- |
| 4 ativos com valores cruzados | 3 → 2 | Exato | 0,054 ms |
| 5 ativos em que a heurística sozinha usa 4 | 4 → 3 | Exato | 0,066 ms |
| 16 ativos | 13 → 8 | Exato | 4,854 ms |
| 100 ativos | 99 → 50 | Heurístico | 0,183 ms |
| 1.000 ativos | 999 → 500 | Heurístico | 1,590 ms |
| 10.000 ativos | 9.999 → 5.000 | Heurístico | 10,975 ms |

Três aquecimentos por caso, 25 execuções até 16 ativos e 10 acima. O caso integrado de quatro pessoas e três despesas mediu 0,073 ms na referência e 0,074 ms no otimizado em 100 repetições. O ganho demonstrado foi uma transferência a menos.

O cenário de histórico longo usou quatro pessoas, 50 despesas e 200 eventos válidos. As projeções consumidas pelo resumo levaram **177,186 ms com o histórico recolhido** e **264,684 ms com ele expandido** (medianas de cinco execuções). Os dois estados foram medidos na versão corrigida. A medição exclui montagem visual, formatação nativa de datas e acesso ao banco. A maior parcela do tempo vem da leitura financeira, mesmo com o plano atual. Esses valores tornam a responsividade uma pendência concreta da #19 no iPhone.

**Riscos a validar antes de integrar.** Bancos migrados para v2 são recusados pelo aplicativo da `main` em v1. A volta ao binário anterior não serve para ler o novo histórico. A identificação no mesmo iPhone depende da confiança entre participantes. Duas declarações distintas podem representar o mesmo pagamento real, por isso a conferência de pessoa e valor importa. O domínio bloqueia uma segunda decisão sobre a mesma operação. O custo de revalidar um histórico longo cresce com as despesas e os eventos. Se a medição no iPhone indicar travamento, a decisão de arquitetura é como reutilizar projeções validadas por revisão do grupo antes de alterar a leitura financeira.

## Roteiro no iPhone

Executar `npx.cmd expo start` dentro de `app/` e abrir a versão em teste no iPhone com Expo Go compatível com SDK 58. Usar grupos fictícios. Registrar modelo, versão do iOS e do Expo Go, data e resultado de cada passo.

1. Em **Grupos → Novo grupo**, adicionar Ana e Beto, deixar ambos presentes, abrir a comanda. Em **Na mesa**, marcar a saída e o retorno de Beto. Lançar em **+ Nova despesa** R$ 33,33, pagadora Ana, apenas Beto em **Quem entra nessa?**. Conferir o total na sessão e voltar pelas abas.
2. Em **Ver o grupo → Quem paga quem**, verificar R$ 33,33 no modo Exato. Em Leve, conferir a sugestão de R$ 33,00, dívida exata e R$ 0,33 de diferença. Em **Mandar no grupo**, comparar a prévia e cancelar o compartilhamento. Num grupo de teste com R$ 33,50, repetir para ver a sugestão de R$ 34,00 e R$ 0,50 de excedente.
3. Escolher Beto em **Quem é você?**. Em **Já paguei**, editar para R$ 20,00, revisar, voltar e confirmar que o histórico continua vazio. Repetir e confirmar a declaração. Conferir a dívida de R$ 33,33 e a autoria no histórico. Fechar o app completamente e reabrir o mesmo projeto sem reinstalar. A declaração ainda deve aguardar confirmação.
4. Trocar para Ana. Usar **Já recebi → Confirmar recebimento** e verificar R$ 13,33 no resumo, nas abas e no texto compartilhado. Fechar e reabrir novamente. Conferir a escolha local, as duas entradas do histórico e uma única baixa de R$ 20,00.
5. Sobre os R$ 13,33, declarar R$ 13,00 e testar recusa por Ana. Repetir e testar cancelamento por Beto. O saldo deve permanecer R$ 13,33. Na terceira tentativa, confirmar como Ana. Restam R$ 0,33 e o dinheiro confirmado soma R$ 33,00.
6. Como Beto, propor o perdão de R$ 0,33. Recusar como Ana, conferir a dívida e propor novamente como Beto. Aceitar como Ana. Conferir **Quitado com ajuste**, dinheiro de R$ 33,00 e perdão de R$ 0,33. Reabrir o app, expandir o histórico e conferir nomes e horários. Acrescentar R$ 1,00 no mesmo sentido e verificar que apenas R$ 1,00 ficou pendente.
7. Criar outro grupo na ordem Ana, Beto, Carla, Davi. Lançar três despesas com consumidor único: Carla paga R$ 20 por Ana, Carla paga R$ 10 por Beto e Davi paga R$ 20 por Beto. Conferir **Plano atual** com três transferências e **Menos transferências** com duas. Alternar Exato/Leve, abrir o compartilhamento, voltar e verificar histórico vazio.
8. Encerrar a sessão pelo canhoto. Em **Grupos → Histórico de sessões**, buscar pelo rolê ou pessoa, abrir a sessão e conferir consumo original, saldo atual e compartilhamento. Repetir o retorno entre grupo, sessão, modais, Início e Acertos. Comparar avatares, selo `+1` numa despesa com acompanhante, ícones, cores e valores com centavos com a interface de referência.
9. Repetir seleção de modo e plano, revisão, erro de valor, confirmação e expansão do histórico com **VoiceOver**. Conferir quem paga, destinatário, valor exato, diferença, opção selecionada e anúncio de erro. Com **Texto Maior**, usar nomes longos e conferir que valor e botão de revisão continuam legíveis e acessíveis acima do teclado. Testar **Reduzir Movimento** e o encerramento alternativo. Em grupo com histórico representativo, observar abertura do resumo, expansão e troca de plano, registrando atrasos perceptíveis.

## Arquivos alterados nesta auditoria

- `app/src/app/(abas)/acertos.tsx` e `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`
- `app/src/components/comanda-expansivel.tsx`, `decisao-acerto.tsx` e `historico-acertos.tsx` no mesmo diretório
- `app/src/data/repositorio-grupos.ts`
- `app/tests/acertos-telas.test.mjs` e `app/tests/persistencia-acertos.test.mjs`
- `app/scripts/benchmark-transferencias.mjs`
- `docs/AUDITORIA_ACERTO_FLEXIVEL.md`, `docs/ACERTO_FLEXIVEL.md` e `CHANGELOG.md`

As três Issues receberam em 29/11/2026 uma seção de verificação numerada pelos critérios originais. O GitHub confirmou as três atualizações com estado aberto. [Issue #17](https://github.com/gui-tarini/projeto-racha/issues/17) · [Issue #18](https://github.com/gui-tarini/projeto-racha/issues/18) · [Issue #19](https://github.com/gui-tarini/projeto-racha/issues/19).
