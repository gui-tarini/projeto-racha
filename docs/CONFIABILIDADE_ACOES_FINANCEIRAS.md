# Confiabilidade das ações financeiras — Issue #33

Auditoria sobre `1662788` na branch `fix/p0-duplicidade-acertos`. Essa revisão é a `main` após a integração do PR #37. O escopo é um aparelho com SQLite local.

## Diagnóstico anterior à correção

| Fluxo | Identificação e trava | Validação e repositório | Sucesso, erro e risco | Diagnóstico |
| --- | --- | --- | --- | --- |
| Declaração pelo devedor | ID de evento e de operação ao abrir formulário. `useAcao` bloqueia dois envios antes do primeiro await. | Autor, limites e IDs únicos no domínio. Fila e revisão SQLite. | Fecha formulário e anuncia após retorno. Erro mantém revisão e IDs. Dois toques na abertura geram IDs extras. | Vulnerável na abertura e na resposta ambígua. |
| Recebimento pelo credor | Mesma trava e dupla de IDs da declaração. | Exige credor, saldo e ausência de declaração pendente do par. Projeção só aplica o evento uma vez. | Erro preserva revisão. Falha de resposta após commit deixa o gestor com saldo antigo. | Vulnerável na abertura e na resposta ambígua. |
| Confirmar pagamento | ID de evento novo na revisão, ID da operação existente. Trava por cartão, compartilhada entre decisões. | Estado declarado e autor credor. Evento terminal proíbe decisão posterior. CAS e transação. | A confirmação efetiva reduz o saldo. A abertura ainda gera ID em cada toque. | Protegido na decisão. Vulnerável na abertura e na resposta ambígua. |
| Recusar pagamento | Mesma trava e identificação da confirmação. | Estado declarado e autor credor. Evento terminal sem baixa. | A recusa vai ao histórico. Erro mantém revisão. | Protegido na decisão. Vulnerável na abertura e na resposta ambígua. |
| Cancelar declaração | Mesmo ID da operação e novo evento. Trava no envio. | Estado declarado e autor devedor. Evento terminal sem baixa. | Cancelamento aparece no histórico. Erro preserva revisão. | Protegido na decisão. Vulnerável na abertura e na resposta ambígua. |
| Propor perdão | ID de evento e operação gerados na abertura. Trava no envio. | Autor devedor e residual atual permitido. A proposta não baixa saldo. | Erro mantém revisão e IDs. Toques na abertura geram IDs extras. | Vulnerável na abertura e na resposta ambígua. |
| Aceitar ou recusar perdão | ID de evento novo e operação existente. Trava compartilhada por cartão. | Estado proposto e autor credor. A decisão é terminal. Só aceite reduz saldo. | Reaparece para nova tentativa após falha. | Protegido na decisão. Vulnerável na abertura e na resposta ambígua. |
| Registrar despesa | O ID é gerado dentro do envio, após a trava. A cada tentativa, outro ID é gerado. | Sessão, rateio e ID validado pelo domínio. Versão da linha conferida pelo repositório. | Sucesso volta à tela anterior. Erro conserva valores, mas perde a identificação da tentativa. | Vulnerável na repetição após falha. |
| Gravar após erro | `useAcao` libera a trava em `finally`. | SQLite reverte falhas transacionais. CAS rejeita a revisão antiga. | Um erro depois do commit não dispara leitura de confirmação. | Vulnerável se o resultado da escrita for desconhecido. |
| Retornar à tela | A revisão visual é local. A lista de pendências usa o histórico do gestor. | Domínio valida estados mesmo se a tela estiver desatualizada. | Uma pendência já publicada continua consultável. Antes de recuperar uma escrita ambígua, a reentrada pode apresentar o estado antigo. | Protegido com snapshot atualizado. Vulnerável com gravação incerta. |

O contexto já rejeita uma segunda atualização durante a primeira. O gestor e o repositório têm filas próprias. O SQLite compara a revisão da linha antes de atualizar e o domínio rejeita IDs repetidos, estados finais e valores inválidos.

## Falhas reproduzidas e correção

| Teste em `acertos-telas.test.mjs` | Antes | Depois |
| --- | --- | --- |
| Dois toques ao abrir pagamento | Gerava quatro IDs para uma única revisão. | Gera um ID de evento e um de operação. |
| Recebimento recuperado após commit com resposta perdida | O banco tinha um recebimento de R$ 30,00 e o gestor ainda mostrava R$ 50,00 pendentes. | A leitura do grupo confirma o registro, publica R$ 20,00 pendentes e anuncia o sucesso uma vez. |
| Despesa após rollback | O primeiro envio usava `teste-ui-1` e a repetição usava `teste-ui-2`. | O formulário reaproveita o ID e a data da tentativa. Após concluir, um callback antigo não grava nem volta de tela outra vez. |

A revisão adquire uma referência síncrona ao abrir. Dois toques no mesmo frame usam uma única revisão. A confirmação continua usando a trava de `useAcao`, que é adquirida antes do primeiro `await`. Ao concluir ou desmontar a revisão, callbacks antigos perdem a referência ativa. O evento conserva o ID e o instante do primeiro envio. O aviso de sucesso usa o ID do evento para anunciar cada registro concluído uma vez.

Se a escrita retornar erro, o gestor consulta a linha do grupo e compara o ID e o conteúdo financeiro da tentativa com o que está persistido. Se encontrar o registro, publica o snapshot do banco e encerra a tentativa. Se o registro estiver ausente, conserva o erro original e a próxima tentativa consciente segue as validações do domínio. Se a consulta falhar, o gestor conserva a tentativa em memória e exige uma leitura antes de qualquer nova escrita daquele grupo. A consulta pode ser repetida na mesma revisão ou após retornar à tela. Se um formulário novo encontrar a gravação anterior confirmada, ele recebe um aviso para conferir o histórico antes de registrar outro lançamento. Outros grupos seguem a fila normal.

O repositório continua com o mesmo esquema SQLite v2 e o mesmo controle de revisão. As regras de autorização, rateio, arredondamento, perdão e otimização passaram sem alteração. A consulta de recuperação usa o [adaptador SQLite do Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).

## Validação em Windows

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | 311 aprovados, 0 falhas, 0 ignorados. Inclui 14 testes novos. |
| `npx.cmd tsc --noEmit` | Aprovado. |
| `npm.cmd run lint` | Aprovado. |
| `npx.cmd expo export --platform ios --output-dir .expo/validacao-p0-duplicidade` | Aprovado. O bundle Hermes contém 1.741 módulos. |

Os quatro comandos foram executados em `app/`. A reprodução direcionada antes da correção terminou com três falhas. O SQLite real do Node 26 confirmou que duas decisões concorrentes deixam um único evento terminal. Uma falha de leitura no primeiro grupo permitiu gravar recebimento em outro. Dois pagamentos distintos de mesmo valor e duas despesas distintas continuaram possíveis. A suíte também cobre histórico após reabrir, consistência das abas, Exato/Leve e otimização condicional.

## Checklist da #33

| Critério | Estado |
| --- | --- |
| Toque duplo e Promise pendente produzem uma chamada efetiva | Atendido. |
| Declaração, recebimento, confirmação, recusa, cancelamento, proposta, aceite e recusa de perdão e despesa | Atendido nos testes de interface e SQLite. |
| Estado terminal único sob confirmação e recusa concorrentes | Atendido no SQLite real. |
| Retry mantém IDs e confere o banco quando a resposta se perde | Atendido, com recuperação da mesma revisão e retorno à tela. |
| Pagamentos legítimos, despesas distintas e grupos independentes | Atendido. |
| Revisão no iPhone, fonte ampliada e capturas antes/depois | Não verificado neste ambiente, que não tem iPhone conectado. A interface usa os componentes e tokens existentes. |

Para conferir no iPhone, use um grupo fictício com R$ 50,00 de dívida, registre R$ 30,00 em **Já recebi** e pressione o botão de confirmação rapidamente duas vezes. Confira um evento e R$ 20,00 pendentes. Repita com uma declaração e com uma despesa, volte à tela e feche e reabra o aplicativo. Confira os botões, o aviso e o histórico com texto ampliado. Os testes simulam eventos e falhas de escrita, e a exportação só valida o empacotamento. A versão web do app orienta abrir o Expo Go.

A proteção é local. A tentativa incerta fica em memória durante a execução do app. Após encerrar o processo, a reabertura recupera os registros do SQLite. A conferência manual continua necessária se alguém transcrever novamente o mesmo pagamento como outro lançamento, com outro ID.

## Arquivos alterados

- Telas `app/src/app/despesa.tsx` e `app/src/app/(abas)/grupos/[grupoId]/resumo.tsx`.
- Componentes `app/src/components/pagamento-acerto.tsx` e `app/src/components/decisao-acerto.tsx`.
- Estado e gravação em `app/src/features/use-revisao-acerto.ts`, `app/src/features/gestor-grupos.ts`, `app/src/features/grupos-contexto.tsx` e `app/src/data/repositorio-grupos.ts`.
- Testes em `app/tests/acertos-telas.test.mjs`, `app/tests/persistencia-acertos.test.mjs`, `app/tests/gestor-grupos.test.mjs` e `app/tests/fixtures/componentes.mjs`.
- Documentação em `docs/CONFIABILIDADE_ACOES_FINANCEIRAS.md`, `docs/PERSISTENCIA_LOCAL.md` e `CHANGELOG.md`.

[Issue #33](https://github.com/gui-tarini/projeto-racha/issues/33)
