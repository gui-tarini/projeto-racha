# Racha — handoff do redesenho (Bloco "reimaginar app") pra implementação em código

Este documento acompanha os arquivos em `referencia-visual/` (as 6 telas `.dc.html` + `app.css` que
geraram o protótipo navegável em `https://claude.ai/artifact/1zyKryHwhxTbivFmiNSZsB`). Eles são
mockups estáticos (HTML/CSS, não React Native) — servem só como referência de estrutura, classes,
cores, copy e hierarquia. Não rodar/importar como código; reconstruir em RN/Expo usando os
componentes e tokens que já existem em `app/src/constants/` e `app/src/components/` (Bloco 1).

## 0. O que já existe e não deve ser recriado
- `app/src/constants/racha.ts`: cores, espaçamento, raio, tipografia, `layout.logoWidth` /
  `logoAspectRatio` (a logo real é `app/assets/images/racha-logo.png`, 1224×270).
- `app/src/constants/comanda.ts`: serrilhado, picote, sombra deslocada, paleta de avatares,
  `corAvatar()`, `iniciais()`.
- `app/src/components/comanda-superficie.tsx`, `linha-picotada.tsx`, `chip-pessoa.tsx`,
  `comanda-expansivel.tsx`.
- `app/src/domain/financeiro.ts`: `calcularResumoFinanceiro` (saldo por sessão) e
  `sugerirAcertos` (acertos somam o grupo inteiro, não só a sessão).

Nada disso muda. O trabalho de código é: (1) reestruturar a navegação pra abas inferiores, (2)
montar as 4 telas abaixo em cima dos componentes do Bloco 1, (3) implementar o gesto de rasgar a
comanda lateralmente pra encerrar sessão, (4) criar um seletor local "quem é você" (ver seção 5).

## 1. Navegação
Bottom tab bar com 3 abas: **Início**, **Grupos**, **Acertos**. `Sessão aberta` é uma tela
empilhada dentro da stack de Grupos (abre a partir de um grupo ou da comanda aberta no Início;
mantém a aba "Grupos" destacada). `Encerrar sessão` é modal/tela cheia aberta a partir da Sessão.

## 2. Telas

### Início (`Home.dc.html`)
- Header: logo real (`racha-logo.png`), sem texto adicional.
- Saudação curta + 1 linha de contexto ("E aí!" / "A conta da X ainda tá rolando.").
- Card "comanda aberta": botão grande cor `action`, abre a sessão em andamento. Mostra nome da
  sessão (itálico serifado) + total (tabular) + CTA "Abrir comanda". Esse card é o atalho principal
  pra não perder a sessão ao fechar o app — mantém.
- Lista "Seus grupos" (2–3 itens, sem scroll longo): avatar, nome do grupo, status curto, e à
  direita o valor:
  - grupo com saldo a favor → número em tinta neutra + **selo** (ver seção 3) "A receber".
  - grupo com saldo contra → número em tinta neutra + rótulo pequeno "a pagar" embaixo, **sem
    caixinha colorida**.
- Rodapé: card "Ver os acertos" (teaser, sem números) → navega pra aba Acertos.
- **Não tem** frase-resumo tipo "sobra R$X pra você receber" — foi removida por não fazer sentido
  nessa tela (ficou só ruído ao lado da comanda aberta).

### Grupos (`Grupos.dc.html`)
- Header: logo real. Título "Seus grupos" + contagem.
- Lista de cards (`group-card`: fundo branco, borda, sombra deslocada 3px/3px, raio 18). Cada card:
  nome do grupo, meta (pessoas + status), e o valor:
  - a receber → número + selo tracejado/rotacionado (mesma família visual do "Acertado").
  - a pagar → número + rótulo pequeno em tinta neutra, sem caixinha.
  - zerado → selo "Acertado" (já aprovado, não mexer).
- CTA "Novo grupo" fixo embaixo.

### Sessão aberta (`Sessao.dc.html`)
- Header com voltar + kicker "Sessão aberta · {grupo}" + nome da sessão em itálico serifado.
- `total-bar`: total em destaque (cor `action`, texto branco, valor tabular grande).
- Controle segmentado **Despesas / Saldos** (estado local, já tem o padrão de implementação no
  `.dc.html` via `renderVals()` — em RN é só `useState`).
  - **Saldos explica**: usa `calcularResumoFinanceiro` da sessão (pago − consumido). É só visão da
    sessão atual, não interfere nos acertos do grupo. Legenda curta abaixo do segmented quando
    "Saldos" está ativo: "Quem pagou mais do que consumiu aparece aqui com o que tem a receber."
  - Valores do Saldos (e também os da lista de Despesas) ficam **sem** vermelho/verde — só sinal
    (+/−) e tinta neutra. A cor parada de banco foi removida em toda a tela.
- Ações fixas embaixo: "+ Nova despesa" (primário) e "Arrastar a aba pra encerrar" (ghost, ícone de
  setas pros dois lados — não pra cima) → abre a tela de Encerrar.

### Encerrar sessão (`Encerrar.dc.html`) — a tela que mais mudou
**Importante, já corrigido duas vezes**: o gesto é **lateral** (puxar a aba pro lado, como se tira
o canhoto de uma comanda de verdade), **nunca** pra cima/baixo. E **não tem seta nem texto
explicando o gesto** — só o picote (tracejado) comunica.
- Um cartão único (`tear-card`), fundo `action`, com:
  - área principal (`tear-main`): "Total da sessão" + valor grande + meta (despesas/pessoas).
  - **costura/picote vertical** (`tear-seam`): faixa de 18px com furinhos redondos (radial-gradient
    criando buracos cor-de-fundo-da-página sobre o azul — visual de canhoto de ingresso), perto da
    borda direita do cartão.
  - aba estreita (`tear-stub`, 54px) com a palavra "ENCERRAR" em caixa alta, rotacionada 90°, bem
    discreta (opacidade baixa) — é o único rótulo que existe, não é instrução, é só o "nome" do
    canhoto, como teria um ingresso de verdade.
- Abaixo: barra de progresso (preenchimento = quanto da aba já foi arrastada) + 1 linha de legenda
  curta ("Arraste a aba pro lado até sentir a vibração — é o corte confirmando.").
- Botão ghost "Cancelar e manter aberta".
- **Implementação em RN**: gesto horizontal com `react-native-gesture-handler`
  (`Gesture.Pan()` limitado ao eixo X, dentro da área da aba/seam), progress ligado a
  `translationX`, vibração leve (`Haptics.impactAsync`) ao passar de ~50%, solta antes da metade =
  cancela sem alterar nada, solta depois = confirma o encerramento. Respeitar
  `ReduceMotion.System` como já é feito em `comanda-expansivel.tsx` — com redução de movimento
  ativada, trocar o arraste por um botão de confirmação simples (mesma ação, sem exigir o gesto).

### Acertos (`Acertos.dc.html`)
- Header: logo real. Chip "Você é: {nome}" com lápis de edição — é o seletor local (seção 5).
- Título "Acertos" + subtítulo deixando claro o filtro: "Só o que é com você — o resto, cada grupo
  resolve por conta própria."
- **Resumo em frase única** (estilo ticket, itálico serifado, cartão tracejado), substituindo os
  dois blocos vermelho/verde que existiam antes: "No fim, sobra R$ 57,00 pra você receber." +
  linha pequena e neutra com o detalhamento ("R$ 75,00 te devem · R$ 18,00 você deve").
- Lista "Com quem" **filtrada pra só mostrar o que envolve a pessoa selecionada** (nem todo mundo
  vê todo mundo — ver seção 5): avatar, "Fulano te deve" / "Você deve pro Fulano", valor em tinta
  neutra (sem cor), tag do grupo de origem embaixo.
- Rodapé: aviso de que são sugestões calculadas, pagamento de verdade acontece fora do app.

## 3. Tratamento visual do saldo (resolve a reclamação de "parece banco")
Regra geral adotada no redesenho: **cor não carrega mais o significado sozinha** — o texto
("a receber" / "a pagar" / "te deve" / "você deve") já é explícito. Isso abre espaço pra tirar o
vermelho/verde genérico:
- **Selo** (`.stamp`): borda tracejada 1.5px, cor `positive`, rotação leve (-4deg), texto pequeno
  caixa alta mono/sans bold. Usado só pra eventos "bons"/resolvidos: "Acertado" e "A receber". Não
  criar uma versão vermelha do selo — dívida em aberto não é "carimbada".
- **Pendência** (`a pagar`, linhas de "você deve"): texto simples em tinta neutra (`ink`), sem
  fundo, sem borda. O peso visual vem do número em negrito, não da cor.

## 4. Logo e identidade
Usar sempre `app/assets/images/racha-logo.png` (lockup ícone+wordmark já pronto) nos headers,
dimensionado a partir de `layout.logoWidth`/`logoAspectRatio` (`racha.ts`). Nunca redesenhar o
ícone ou reconstruir "racha" como texto solto — a fonte do wordmark já está dentro da imagem.

## 5. Conceito novo (ainda não existe no domínio): "quem é você"
Seletor local por dispositivo/grupo — **não é login/autenticação**, é só uma preferência local que
diz à tela de Acertos quem é "você" pra filtrar a lista. Precisa de:
- Um campo de preferência local (AsyncStorage ou similar, fora de `app/src/domain/`), guardando o
  `participanteId` escolhido por grupo (ou um padrão global, a decidir na implementação).
- UI simples: o chip "Você é: {nome}" na tela de Acertos, com edição (abre um picker com os
  participantes do grupo ativo).
- Isso é novo e vai precisar de uma decisão de arquitetura pequena antes de codar (onde mora essa
  preferência, se é por grupo ou global). Não inventar isso silenciosamente — alinhar antes.

## 6. O que não mudou e deve ser respeitado
- Linguagem de comanda/recibo (serrilhado, picote, sombra deslocada, tipografia editorial/mono).
- Paleta base aprovada (creme, azul-violeta, lima, tinta) + os acentos novos do Bloco 1 (`outline`,
  `lilac`, `peach`).
- Regras financeiras (`app/src/domain/`) e contratos de dados (`app/src/data/`) — a reimaginação é
  só de UI/UX e navegação.
