# Teclado nativo nos formulários — Issue #36

## Reteste de foco automático

Branch `fix/p0-foco-automatico-teclado`, baseada na `main` em `a580a59`.

No iPhone, a primeira correção permitiu rolar com o teclado aberto, mas o campo
focado ainda podia ficar encoberto. O teste de regressão reproduziu uma falha
concreta do código anterior. Quando o teclado começava a abrir e a
`ScrollView` ainda informava a altura antiga, a tela calculava que um campo
estava visível e deixava de rolar. No teste, a área do modal começava em
160 pontos, a rolagem ainda tinha 530 pontos de altura e o teclado cobria
tudo a partir de 480 pontos. A área útil era de 320 pontos. O campo exigia
rolar 116 pontos e o código anterior não enviou o comando. A sequência exata
de eventos do relato ainda precisa ser conferida no aparelho.

A nova medição lê a área da rolagem, o campo, o bloco com rótulo e erro e o
deslocamento nativo no mesmo quadro. No iOS, limita a altura visível pelo
quadro informado pelo teclado, mesmo se o layout anterior ainda estiver em
uso. No fim de uma lista longa, aguarda que o layout comporte o deslocamento
inteiro. Se o campo ainda estiver sem medidas durante o `autoFocus`, tenta
medir novamente por até dois quadros adicionais. Eventos próximos usam o foco
mais recente. Eventos de fim de animação do iOS pedem uma nova leitura sem
sobrescrever o quadro mais recente informado durante a transição. A rolagem
só se move o necessário para mostrar o bloco quando ele cabe ou prioriza a
entrada quando a altura disponível é menor. [Elementos nativos do React Native](https://reactnative.dev/docs/element-nodes) · [Eventos do teclado](https://reactnative.dev/docs/keyboard).

### Validação automatizada

| Comando em `app/` | Resultado |
| --- | --- |
| `npm.cmd test` | 320 aprovados, 0 falhas. |
| `npx.cmd tsc --noEmit` | Aprovado. |
| `npm.cmd run lint` | Aprovado. |
| `npx.cmd expo export --platform ios --output-dir .expo/validacao-p0-foco-automatico` | Exportação concluída, com 1.742 módulos. |

Os testes novos cobrem o primeiro toque com o layout anterior do modal, a
troca rápida de foco após rolagem manual e eventos fora de ordem durante
mudanças de altura e fechamento do teclado. Os testes existentes também
cobrem o fim da lista, erro de validação e `autoFocus` com medidas atrasadas.

### Como repetir no iPhone

Execute `npx.cmd expo start --go` em `app/` com a branch do reteste aberta.
No Expo Go, use um grupo fictício com pelo menos 20 pessoas.

1. Em **Começar rolê**, toque no campo de nome perto do topo. Se ele já
   couber acima do teclado, confirme que a tela fica no lugar.
2. Feche o teclado. Role até **Adicionar pessoa**, deixando o campo perto
   da borda inferior. Toque uma vez e tire o dedo da tela. Confira que o
   rótulo, o campo e o cursor sobem sozinhos. Depois role até o rodapé e
   confirme que **Abrir a comanda** fica alcançável com o teclado aberto.
3. Digite um nome repetido e toque em **Adicionar**. Confira se o erro
   aparece, corrija o nome e repita. Durante uma edição, alterne rapidamente
   entre dois campos visíveis e confirme que a tela acompanha o último toque.
4. No detalhe do grupo, toque no último participante para renomeá-lo.
   Confira que o teclado abre e a entrada com foco automático aparece
   inteira. Role até **Salvar** e repita com **Desistir**.
5. Repita no modal **Nova despesa**, no campo de descrição, e em uma tela
   comum. Teste com textos maiores e com a barra de sugestões ativa.
   Confira a altura após fechar e reabrir o teclado, a preservação do
   rascunho, a rolagem manual e o teclado próprio de valores da despesa.

Uma gravação curta do primeiro toque, sem rolagem manual até o cursor aparecer,
permite conferir a regressão. Registre o modelo do iPhone, a versão do iOS e a
rota. O comportamento das animações nativas e a posição final em modais ainda
dependem do reteste físico. A Issue #36 segue aberta até a confirmação.

## Primeira correção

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
