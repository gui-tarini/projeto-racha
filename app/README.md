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

- **Grupos:** criar, listar, selecionar e renomear; cadastrar/renomear participantes.
- **Sessão:** iniciar, registrar entradas/saídas, visualizar presentes e histórico,
  encerrar quando quiser (saídas em aberto recebem o horário do encerramento) e
  consultar sessões encerradas.
- **Acompanhantes:** +1 na própria linha da pessoa; contam como cotas extras na
  parte dela e podem ser ajustados só em uma despesa.
- **Despesa:** informar descrição e valor em reais, escolher pagador e confirmar
  consumidores sugeridos pela presença, com seleção manual independente.
- **Histórico:** consultar despesas e parcelas já confirmadas.
- **Resumo:** valores pagos, consumo, saldo a receber/a pagar e sugestões de acerto
  do grupo. Sugestões não executam pagamentos nem registram quitações.

Datas e horários são os do aparelho ao executar cada ação. Não há lançamento
retroativo: o núcleo exige ordem cronológica na sessão. Valores aceitam vírgula
ou ponto decimal, até duas casas, sem separador de milhares (ex.: `100,50`).
O texto é convertido diretamente para centavos inteiros, sem `parseFloat`.

## Demonstração curta do bar

1. Crie um grupo e cadastre Ana, Bruno, Carla e Diego.
2. Inicie uma sessão e registre a entrada somente de Ana e Bruno.
3. Toque em **Adicionar despesa**. Informe descrição e `100,00`, escolha Ana como
   pagadora e confirme consumidores Ana e Bruno. Salve.
4. Registre a entrada de Carla e Diego.
5. Adicione outra despesa de `100,00`, paga por Bruno, com os quatro consumidores.
6. Abra **Ver resumo financeiro do grupo**. Consumo esperado: Ana R$ 75,00,
   Bruno R$ 75,00, Carla R$ 25,00, Diego R$ 25,00. Ana e Bruno têm R$ 25,00 a receber;
   Carla e Diego têm R$ 25,00 a pagar.
7. Volte à sessão. A primeira despesa continua com duas parcelas de R$ 50,00;
   a segunda tem quatro parcelas de R$ 25,00.
8. Encerre a sessão, com ou sem saídas marcadas. Ela continua acessível no grupo.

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
- `src/components/`: interface reutilizável.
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
