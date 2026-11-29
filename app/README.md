# Racha — MVP mobile

Aplicativo Expo Router/React Native para dividir despesas em grupos, com sessões,
presença, pagadores, consumidores, saldos e sugestões de acerto. Os dados ficam no
SQLite local do aparelho. O domínio financeiro permanece independente da interface
e da persistência; exemplos do bar existem apenas em testes e documentação.

## Iniciar no Windows e abrir no Expo Go do iPhone

Com Node.js **24.12 ou superior**, execute a partir da raiz do repositório:

```powershell
cd app
npm.cmd ci
npx.cmd expo start
```

Use uma versão do Expo Go compatível com a SDK 58. Mantenha computador e iPhone
na mesma rede Wi-Fi e abra o QR code com a câmera do iPhone. O Expo Go abrirá o
projeto. Mantenha o Metro em execução durante a demonstração. Se a conexão LAN
for bloqueada, confira o acesso do Node/Metro no firewall do Windows.

O `expo-sqlite ~58.0.18` está incluído no Expo Go e foi instalado pelo comando
`npx.cmd expo install expo-sqlite`, que seleciona a versão compatível. Não é preciso
instalar Xcode ou criar backend para este fluxo. A instalação e compatibilidade
seguem a [documentação oficial da SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).

## Fluxo disponível

Três abas: **Início**, **Grupos** e **Acertos**.

- **Início:** comandas abertas, até três grupos e atalho para os acertos. Sem
  comanda aberta, aparece **Começar um rolê**.
- **Grupos:** cartões com a situação de cada um, **Novo grupo** (monta o grupo ao
  começar um rolê) e histórico de sessões.
- **Sessão:** total, **Na mesa** (presença, +1, gente nova), visões **Despesas**
  e **Saldos**, **+ Nova despesa** e encerramento.
- **Encerrar:** puxe a aba do canhoto para o lado até vibrar e solte. Com
  "Reduzir movimento" ligado, aparece um botão.
- **Acertos:** toque em **Você é** e marque seu nome em cada grupo. A tela mostra
  só o que te devem e o que você deve, em separado. O app só calcula; nenhum
  pagamento é executado.

Datas e horários são os do aparelho ao executar cada ação. Não há lançamento
retroativo: o núcleo exige ordem cronológica no rolê. O valor é digitado como
numa maquininha (`1`, `0`, `0`, `0`, `0` → R$ 100,00) e vira centavos inteiros
sem vírgula para interpretar e sem `parseFloat`.

## Demonstração curta do bar

1. **Começar um rolê** → Galera nova → adicione Ana e Bruno → **Abrir a comanda**.
2. **+ Nova despesa**: `10000` no teclado (R$ 100,00), Ana pagou, Ana e Bruno entram.
3. Na comanda, abra **Na mesa** e, em "Chamar gente nova", ponha Carla e Diego na mesa.
4. **+ Nova despesa**: R$ 100,00, Bruno pagou, os quatro entram.
5. Visão **Saldos**: consumo Ana R$ 75,00, Bruno R$ 75,00, Carla e Diego R$ 25,00;
   Carla e Diego pagam R$ 25,00 cada.
6. **Arrastar a aba pra encerrar** → puxe o canhoto. Quem não marcou saída sai junto.
7. **Acertos do grupo** mostra as transferências e permite mandar no grupo.

O [roteiro completo](../docs/CENARIO_BAR.md) explica os dados e os resultados.
Você pode usar outros nomes, valores e quantidades sem alterar o código.

## Verificar a persistência

Aguarde o término de cada salvamento. Feche o Expo Go pelo seletor de aplicativos
e reabra o mesmo projeto no mesmo iPhone. Confira grupo, participantes, sessão,
entradas/saídas, despesas, parcelas e resumo. Repita com uma sessão encerrada e
com um participante renomeado. Os valores financeiros devem ser os mesmos.

O banco não é apagado ao recarregar o JavaScript. Desinstalar o aplicativo/Expo Go
ou limpar seus dados pode remover os registros. Não há backup ou sincronização.
Falhas de armazenamento são mostradas; o aplicativo mantém o último estado salvo
e permite tentar novamente, sem apagar dados automaticamente.

Esquema, migração, integridade e decisões: [Persistência local](../docs/PERSISTENCIA_LOCAL.md).

## Verificações

Na pasta `app/`:

```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
npx.cmd expo install --check
```

Se o TypeScript apontar apenas rotas antigas após atualizar a branch, inicie
`npx.cmd expo start` uma vez para o Expo regenerar `.expo/types/router.d.ts`.
Não edite esses tipos gerados manualmente.

Verificação adicional de empacotamento iOS, sem executar em aparelho:

```powershell
npx.cmd expo export --platform ios --output-dir .expo/validacao-ios
```

As suítes anteriores foram preservadas. Os testes executam TypeScript com o suporte
nativo do Node; não instalam Jest nem dependem do bridge nativo Expo SQLite.
Os testes novos usam SQLite real do `node:sqlite`, inclusive um banco temporário
fechado/reaberto, e validam o fluxo integrado, centavos, migração, corrupção,
conflitos e falhas de gravação. `tsc` verifica os tipos separadamente.

Validação local da Sprint 3: **74 testes passaram**, incluindo os 62 anteriores;
tipos, lint e `expo install --check` passaram. Metro iniciou e o bundle iOS foi
gerado com sucesso. Isso não inclui execução física no iPhone.

## Arquitetura e limitações

- `src/app/`: rotas e formulários mobile.
- `src/components/` e `src/ui/`: interface reutilizável.
- `src/features/`: estado, ações serializadas e conversão/formatação dos valores.
- `src/domain/`: regras puras existentes, sem React/Expo/SQLite.
- `src/data/`: repositório SQLite e reconstrução validada do grupo.

O [motor igualitário](src/domain/rateio-igualitario.ts) recebe total em centavos e
IDs ordenados, devolve parcelas e distribui restos deterministicamente. Consulte
os [contratos do núcleo](../docs/NUCLEO_MODULAR.md) e a
[arquitetura](../docs/ARQUITETURA.md).

A interface prioriza um aparelho mobile. Web exibe orientação para abrir no Expo Go;
SQLite web/WASM não está configurado. O resumo abrange todas as sessões do grupo.
Não há edição/exclusão de despesas, pagamentos reais, dependentes, percentuais,
compensação entre grupos, autenticação ou sincronização.

Não foi realizado teste físico no iPhone neste ambiente Windows. Testes de SQLite
do Node e empacotamento iOS não substituem a verificação manual de teclado,
navegação, bridge nativo e persistência no Expo Go. O aviso preexistente do Node
`MODULE_TYPELESS_PACKAGE_JSON` não impede os testes. A vulnerabilidade acompanhada
na Issue #5 permanece fora do escopo; não use `npm audit fix --force`.
