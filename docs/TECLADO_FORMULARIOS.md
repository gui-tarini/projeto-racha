# Teclado nativo nos formulários — Issue #36

Branch `fix/p0-teclado-formularios`, baseada em `fa7de56`, que contém a correção da #33.

## Diagnóstico

A causa exata da sobreposição no iPhone ainda precisa de reprodução no aparelho. A inspeção encontrou dois pontos concretos. O `KeyboardAvoidingView` ajustava a área geral com um deslocamento derivado da altura do cabeçalho, mas `Tela` não rolava até o campo focado. O `keyboardDismissMode="on-drag"` fechava o teclado quando a pessoa tentava rolar até o campo ou a ação. Em um modal, o topo da tela e o do cabeçalho podem ter posições diferentes. Rodapés altos e texto ampliado também podem reduzir o espaço disponível para a lista. Essas condições tornam o problema mais provável.

O relatório de identidade visual e o handoff registrados no repositório serviram de referência. O PDF original do manual não estava disponível nesta cópia. [Revisão do manual](REVISAO_IDENTIDADE_VISUAL.md) · [Handoff do redesenho](referencia-visual-redesenho/DESIGN_HANDOFF.md).

## Correção

- No iOS, `Tela` mede sua área útil na janela, já dentro da área segura, e compara com o quadro informado pelo teclado. O novo ajuste substitui o anterior e acompanha mudanças de altura, como a barra de sugestões. Cabeçalhos nativos, cabeçalhos próprios e gestos mantêm seus layouts. No Android, o espaço vem do redimensionamento do sistema. No web, a rolagem para foco segue o navegador. [React Native Keyboard](https://reactnative.dev/docs/keyboard) · [Medição de layout](https://reactnative.dev/docs/the-new-architecture/layout-measurements) · [Configuração Android](https://docs.expo.dev/versions/v58.0.0/config/app/#softwarekeyboardlayoutmode).
- `Campo` informa qual entrada está focada. Após o layout, a tela rola apenas se o bloco estiver fora da área visível. Quando o bloco com rótulo e erro é maior que a área, dá prioridade ao campo. A medição é descartada se o foco mudar. Listeners e quadros agendados são removidos na desmontagem.
- O rodapé fica fixo com o teclado fechado. Com o teclado aberto, as ações ficam ao final da lista rolável. A árvore do formulário permanece montada e preserva o texto. Rolar mantém o teclado aberto. Botões de adição, renomeação e revisão de valor mantêm o teclado enquanto o campo continua visível, inclusive quando um erro precisa ser corrigido. Enter, foco, blur e propriedades do campo continuam chegando ao `TextInput`. [React Native ScrollView](https://reactnative.dev/docs/scrollview#keyboardshouldpersisttaps) · [React Native TextInput](https://reactnative.dev/docs/textinput).

## Validação automatizada

Em `app/`, no Windows:

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | 317 aprovados, 0 falhas, 0 ignorados. Seis testes novos. |
| `npx.cmd tsc --noEmit` | Aprovado. |
| `npm.cmd run lint` | Aprovado. |
| `npx.cmd expo export --platform ios --output-dir .expo/validacao-p0-teclado` | Aprovado. Bundle iOS com 1.742 módulos. |

A verificação inicial de tipos e lint apontou tipos de referências incompatíveis com o RN 0.88 e alterações de estado interno fora do hook. O código passou a usar `ComponentRef` e ajustar as referências dentro do hook. As verificações finais passaram.

Os testes simulam geometria e eventos de teclado, foco e layout no Node. Exercitam formulário com rodapé, lista longa, nome repetido, toque único, autoFocus dinâmico, busca sem rodapé, abertura e fechamento, callbacks e redimensionamento Android. A suíte de regressão inclui os acertos, a proteção da #33, os componentes de entrada e os teclados numéricos próprios.

## Roteiro no iPhone

Na branch da correção, execute `npx.cmd expo start --go` a partir de `app/` e abra no Expo Go. Use dados fictícios. Anote modelo do iPhone, versão do iOS e do Expo Go, tamanho do texto e ajustes de digitação.

| Cenário | O que fazer | Resultado a conferir |
| --- | --- | --- |
| Novo rolê, com rodapé | Digite o nome do rolê. Com pelo menos 20 participantes, role até **Adicionar pessoa**, digite um nome longo e toque no botão de adição sem fechar o teclado. Repita com Enter. | Texto e cursor ficam visíveis. A lista rola com o teclado aberto. A ação funciona com um toque e **Abrir a comanda** pode ser alcançado rolando. |
| Adição e validação | No detalhe do grupo, tente adicionar um nome existente. Corrija e adicione um nome novo. Repita em **Na mesa → Chamar gente nova** em uma sessão aberta. | O erro aparece junto do campo. O texto pode ser corrigido. Cada adição válida cria uma pessoa. |
| Renomeação com autoFocus | Toque no nome do grupo e no último participante da lista. Digite e experimente **Salvar** e **Desistir** em edições separadas. | O teclado abre e o campo aparece inteiro. Ações alcançáveis. Salvar atualiza o nome. Desistir conserva o nome anterior. |
| Descrição de despesa | Abra **+ Nova despesa**, use o teclado de valores do app e depois digite em **Ou escreva (opcional)**. | O teclado numérico próprio continua funcionando e o teclado nativo aparece no campo de descrição. Valor e texto são preservados. |
| Histórico, sem rodapé | Abra **Histórico de sessões**, pesquise por nome longo e role os resultados. | A busca fica visível e os resultados continuam roláveis. |
| Acertos | Como devedor, abra **Já paguei**, digite o valor e revise. Como credor, abra **Já recebi** e use o teclado do app. | A entrada nativa aparece no devedor. O teclado do credor continua sendo o próprio do app. Repita o teste de toque duplo da #33. |
| Tela pequena, texto grande e sugestões | Repita os campos superior e inferior no menor iPhone disponível, com texto aumentado e teclado preditivo/autocorreção. Aceite uma sugestão e digite um texto longo. | Campo e cursor permanecem legíveis. Os erros e ações podem ser alcançados rolando. |
| Fechamento e navegação | Abra e feche o teclado três vezes durante uma edição. Alterne entre abas, abra uma folha, use voltar e reabra a tela. | A altura normal volta sem faixa vazia. A edição em andamento conserva o texto e as rotas seguem o fluxo usual. |

Capture a versão anterior e a corrigida no mesmo aparelho, com a mesma tela, lista fictícia e configuração de teclado. Em cada versão, registre o campo focado com o teclado aberto, o estado após rolar até a ação e a tela depois de fechar o teclado. Vídeo curto é suficiente para mostrar tap único, mudança de altura e retorno ao layout normal. Anote a rota, o resultado de cada cenário e eventuais diferenças.

O teste físico no iPhone, as capturas e a experiência nativa com texto ampliado estão pendentes. O Android só foi coberto na simulação de eventos. O app web exibe a orientação para abrir no Expo Go e o fluxo completo com SQLite local é para dispositivo. Para fechar a #36, a equipe precisa confirmar o relato original e os cenários acima no iPhone e anexar as evidências.

## Arquivos alterados

- Interface compartilhada em `app/src/ui/tela.tsx`, `entrada.tsx`, `acao.tsx`, `use-teclado-formulario.ts` e `medidas-formulario.ts`.
- Ações locais em `app/src/app/novo-role.tsx`, `app/src/app/(abas)/grupos/[grupoId]/index.tsx`, `app/src/app/(abas)/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx` e `app/src/components/pagamento-acerto.tsx`.
- Testes em `app/tests/teclado-formulario.test.mjs` e `app/tests/fixtures/componentes.mjs`.
- Documentação em `docs/TECLADO_FORMULARIOS.md` e `CHANGELOG.md`.

[Issue #36](https://github.com/gui-tarini/projeto-racha/issues/36)
