# Revisão da identidade visual — 25/11/2026

Branch: `fix/revisao-identidade-visual`, criada a partir de `origin/main`
(`eb77183`, integração da identidade inicial). O estado de commits e PRs deve ser
consultado no histórico do Git, para não manter informações de fluxo desatualizadas.

## Referência obrigatória e método de conferência

Foi lido integralmente o PDF **Racha_Manual_de_Design_da_Marca.pdf**, versão 1.0,
fornecido pelo usuário em 25/11/2026. As **sete páginas** tiveram o texto extraído
e foram renderizadas e inspecionadas visualmente. SHA-256 do arquivo consultado:
`b5c3093fb0f7f93ac3ff5f167bbe74e6842f4811b815b39d7b390eb38641bb84`.

O acesso ao documento está resolvido. A pendência anterior de leitura do link
compartilhado foi substituída por esta conferência da cópia local. O PDF original
não foi alterado nem incorporado ao aplicativo.

As referências normativas são as páginas 2 (voz), 3 (marca), 4 (cor/tipografia),
5 (componentes/estados), 6 (fluxo ilustrado) e 7 (aplicação/checklist). A imagem
enviada também foi usada como referência de composição, mantendo a notinha do
PDF e dos assets oficiais. A paleta e a tipografia existentes correspondem ao
manual e foram preservadas em `app/src/constants/racha.ts`.

**A conferência do manual contra o código foi concluída.** A aprovação visual do
aplicativo em aparelho permanece pendente: inspecionar o PDF e os estilos não
comprova o comportamento de teclado, leitor de tela, fontes ampliadas ou launcher.
Mockups não são evidência de funcionalidades implementadas.

## Correções implementadas e evidências

| Ponto solicitado | Implementação | Verificação realizada | Pendente |
| --- | --- | --- | --- |
| Hierarquia da sessão — p. 6 | Saldos nomeados de todos os participantes da sessão, total de cada despesa em destaque, consumidores identificados e ações de despesa/acertos no rodapé. Não há participante escolhido como usuário principal. | Comparação estática com o fluxo do PDF, TypeScript e empacotamento nativo. Cálculos existentes preservados. | Composição renderizada no aparelho. |
| Saldos sem usuário principal | `Saldo` exige o nome do participante. Cartões, linhas financeiras e labels de acessibilidade identificam a pessoa. | Inspeção estática dos usos e contrato TypeScript. | Leitura com VoiceOver/TalkBack e nomes longos. |
| Escopo financeiro claro — p. 2 e 6 | Saldos da sessão usam o resumo do domínio sobre suas despesas; acertos continuam abrangendo todas as sessões do grupo. Nenhum algoritmo alterado. | Código e testes anteriores do domínio. | Conferência visual com vários grupos e sessões. |
| Composição e tokens — p. 4, 5 e 7 | Escalas 4/8/12/16/24/32, margens e cartões de 16, raios 12/14/18 e fonte do sistema mantidos. Grupos existentes precedem a criação; renomeação fica após os fluxos frequentes. | Comparação estática dos tokens com o PDF. | Refluxo visual em aparelhos pequenos. |
| Ícone Android | `adaptiveIcon.foregroundImage` aponta para `racha-icon.png`; fundo usa `#3022D8`. Removidas as referências do template a fundo e ícone monocromático. | Configuração e inspeção do PNG oficial. | Instalar build Android e verificar máscaras do launcher. |
| Logo e notinha — p. 3 | Assets preservados sem edição/recriação. Logo de 136 dp, acima do mínimo de 120, com proporção original e respiro de 8 dp, superior a um quarto de sua altura de 30 dp. | PNG inspecionado sobre creme, teste da proporção/largura/respiro e Git sem alterações nos assets. | Legibilidade percebida no aparelho e máscaras Android. |
| Ações, teclado e área segura | Rodapé fora da rolagem, dentro do ajuste de teclado e da área segura. Altura do cabeçalho obtida pelo Expo Router em lugar do deslocamento fixo. Botões dispensam o teclado ao acionar. | Código e bundles iOS/Android. | Teclado físico na tela, gesto de rolagem e fontes ampliadas. |
| Acessibilidade — p. 4, 5 e 7 | Labels, cabeçalhos, estados de seleção/desabilitado, check/círculo e texto “Erro”. Saldos têm “A pagar/A receber/Saldo zerado”, além das cores. Texto escalável, sem truncamento imposto; alvos mínimos de 44 × 44. | Inspeção estática; contraste e dimensões-base verificados automaticamente. | Aparelho com leitor de tela e tamanhos ampliados. |
| Validação junto ao controle — p. 5 | Descrição, valor, pagador e consumidores mostram erros perto do campo correspondente. Falhas de gravação ficam junto ao botão de salvar. Conversão monetária existente reutilizada. | Código e TypeScript. | Foco e anúncio de erros com teclado e leitor de tela. |

O rodapé de sessões abertas oferece “Nova despesa” como ação principal e
“Ver acertos do grupo” como secundária. Em
sessões encerradas, oferece os acertos; despesas e histórico permanecem visíveis.
Os estados vazios e os formulários existentes foram mantidos.

## Assets oficiais

- `racha-logo.png`: **1224 × 270**, proporção **4,5333:1**, com transparência.
  A renderização usa essa proporção por `aspectRatio`; o tamanho já adotado de
  136 dp foi preservado e `minWidth` impede redução abaixo de 120 dp. O respiro
  externo é de 8 dp, proveniente de `space.sm`: a altura total renderizada do logo
  é de 30 dp, portanto a exigência de um quarto da altura da notinha é satisfeita
  de forma conservadora por 8 dp ≥ 7,5 dp. A geometria foi conferida por teste.
- `racha-icon.png`: **1024 × 1024**, notinha em destaque sobre o roxo oficial.
  Continua sendo usado nos ícones geral, iOS e web e agora no adaptativo Android.
- Não foi criado um novo símbolo nem alterada a geometria da notinha.
- O ícone monocromático do template foi retirado da configuração; um asset oficial
  monocromático para ícones temáticos Android continua pendente, caso seja exigido.

O empacotamento JavaScript não comprova o resultado do ícone no launcher. Para
verificar o ícone adaptativo é preciso uma instalação Android própria; o Expo Go
não substitui essa validação. Configuração segue a
[referência da SDK 58](https://docs.expo.dev/versions/v58.0.0/config/app/#adaptiveicon)
e as [orientações Android para ícones adaptativos](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive).

## Contraste

Os testes usam luminância relativa sRGB e conferem o limite de **4,5:1** para
texto normal, conforme a [WCAG 2.2, critério 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
Não são uma auditoria integral de acessibilidade ou uma simulação de tela.

| Combinação dos tokens | Razão calculada |
| --- | ---: |
| `surface` / `action` | 8,95:1 |
| `ink` / `background` | 15,74:1 |
| `muted` / `surface` | 7,09:1 |
| `muted` / `background` | 6,44:1 |
| `positive` / `positiveBackground` | 6,43:1 |
| `negative` / `negativeBackground` | 7,16:1 |
| `action` / `selected` | 7,59:1 |
| `ink` / `highlight` | 15,11:1 |

`border` sobre `surface` tem apenas 1,45:1. Esse token continua em divisórias e
cartões decorativos; campos e escolhas usam `muted` para tornar o contorno
identificável. O [critério 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
orienta contraste de 3:1 para informação visual necessária à identificação de
controles ativos. Estados desabilitados continuam explicitados pelas propriedades
de acessibilidade e pela indisponibilidade da ação, além da opacidade.

## Validação automatizada

Executado na pasta `app/`:

| Comando | Resultado |
| --- | --- |
| `npm.cmd test` | **84 testes passaram:** 74 existentes preservados, 8 de contraste e 2 de geometria/configuração dos assets. |
| `npx.cmd tsc --noEmit` | Sem erros. |
| `npm.cmd run lint` | Sem erros. |
| `npx.cmd expo export --platform ios --platform android --output-dir .expo/revisao-identidade` | Bundles iOS e Android gerados. |
| `git diff --check` | Sem erros de whitespace. |

Os diretórios `domain/`, `data/` e `features/` e os assets oficiais não foram
modificados. Não foram adicionadas dependências. Persistem os avisos preexistentes
do Node sobre o tipo de módulos; eles não impediram os testes.

## Validação manual ainda necessária

Não foi realizada inspeção renderizada no iPhone ou Android nesta sessão. A
implementação de margens, proporções, rótulos, rolagem e áreas seguras foi conferida
no código, não por uso real do aplicativo.

1. Conferir a composição do aplicativo renderizado contra as páginas 3 a 6 do
   manual, cuja leitura e inspeção do documento já foram realizadas.
2. Abrir o app no iPhone com texto em 100%, 150% e 200%, incluindo nomes longos e
   valores grandes. Verificar cortes, quebra de linhas e alcance das ações.
3. Abrir o teclado decimal em nova despesa; rolar pagador/consumidores e conferir
   o rodapé, a área do gesto inferior e as mensagens de validação.
4. Com VoiceOver e TalkBack, conferir ordem de foco, labels dos valores, indicação
   de participante, checkbox/radio e disponibilidade dos botões.
5. Reproduzir o bar, conferir parcelas e acertos; repetir com outra sessão para
   distinguir os saldos desta sessão dos saldos acumulados do grupo.
6. Instalar build Android e conferir a notinha em máscaras circular e arredondada,
   incluindo tamanhos reduzidos e a configuração de ícones temáticos.

## Limites dos exemplos do manual

A página 6 ilustra edição de despesa e Bruno assumindo a parte de Bia. Esses
recursos não foram implementados nem representados como disponíveis: dependentes,
responsáveis e edição continuam fora deste escopo. A apresentação usa os pagadores,
consumidores e saldos reais que o domínio já suporta.

Nenhum participante do exemplo foi fixado como usuário principal. Todos os saldos
exibidos têm nome, e o escopo sessão/grupo é explícito. “Saldo zerado” foi mantido
em vez de sugerir um pagamento efetivamente realizado pelo estado “Acertado”.
Fotografia de campanha e peças de apresentação não foram incorporadas à aplicação.

**Conclusão:** o manual completo foi conferido contra a implementação e as
correções técnicas passaram nos testes. A aprovação visual e de acessibilidade
no aparelho continua pendente, separada da inspeção estática e da leitura do PDF.

## Arquivos da revisão

- `app/app.json`
- `app/src/constants/racha.ts`
- `app/src/components/mobile.tsx`
- `app/src/components/lista-despesas.tsx`
- `app/src/app/index.tsx`
- `app/src/app/grupos/[grupoId]/index.tsx`
- `app/src/app/grupos/[grupoId]/resumo.tsx`
- `app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx`
- `app/src/app/grupos/[grupoId]/sessoes/[sessaoId]/despesa.tsx`
- `app/tests/contraste.test.mjs`
- `docs/REVISAO_IDENTIDADE_VISUAL.md`
