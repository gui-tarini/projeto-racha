# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Rateio igualitário — Issue #2

O motor fica em `src/domain/rateio-igualitario.ts`, independente de React, Expo e banco de dados.

```ts
import { ratearIgualmente } from './src/domain/rateio-igualitario';

const parcelas = ratearIgualmente(10000, ['ana', 'bruno', 'carla']);
// [
//   { participanteId: 'ana', valorCentavos: 3334 },
//   { participanteId: 'bruno', valorCentavos: 3333 },
//   { participanteId: 'carla', valorCentavos: 3333 },
// ]
```

- O total deve ser um inteiro seguro não negativo em centavos (`10000` = R$ 100,00).
- A lista deve conter ao menos um ID de texto não vazio, sem duplicados.
- Os IDs são preservados e comparados exatamente como recebidos.
- A saída contém uma parcela por ID, na ordem da entrada. Os primeiros IDs recebem
  um centavo adicional cada, até acabar o resto; a soma corresponde ao total.
- Zero centavos é aceito; algumas parcelas podem ser zero quando há mais pessoas que centavos.
- Entradas inválidas lançam erros; a função não altera a lista recebida.

### Executar os testes no Windows

Use **Node.js 24.12 ou superior** para os testes, que executam o TypeScript diretamente
com o suporte nativo do Node. Não há novas dependências nem mudanças na configuração do Expo.
Os arquivos `.test.mjs` são JavaScript com módulos; eles importam a função TypeScript real.

Na pasta `app/`, execute:

```powershell
node --version
npm.cmd test
npx.cmd tsc --noEmit
npx.cmd expo lint
```

`npm.cmd test` confere os resultados e as validações em tempo de execução. O Node
remove as anotações de tipo, mas não verifica os tipos: essa é a função do `tsc`.
Os testes cobrem o exemplo da Issue, divisões exatas e com resto, soma das parcelas,
uma pessoa, total zero, limites de precisão, entradas inválidas e preservação da entrada.

### Cenário do bar — Issue #3

O [roteiro da demonstração](../docs/CENARIO_BAR.md) descreve o fluxo planejado,
os dados necessários e as funcionalidades ainda pendentes no aplicativo.
`npm.cmd test` também executa `tests/cenario-bar.test.mjs`: duas despesas de
R$ 100,00 geram consumo acumulado de R$ 75,00 para Ana e Bruno e R$ 25,00 para
Carla e Diego, usando o motor existente. Há variações de seleção manual e centavos
residuais. Essa validação é de cálculo; o fluxo visual ainda será implementado.

### Núcleo modular — Issue #8

Grupos, participantes, sessões, presença, despesas, consumo, pagamentos e saldos
agora têm funções puras em `src/domain/`. As sugestões de acerto são restritas ao
grupo e não executam pagamentos. Todos os dados vêm das entradas; exemplos ficam
em testes e documentação. O aplicativo ainda exibe o template.

Consulte [contratos, decisões e execução](../docs/NUCLEO_MODULAR.md).
`npm.cmd test` também valida cada módulo e o fluxo completo em
`tests/nucleo-integrado.test.mjs`, preservando as suítes anteriores.

Referências: [TypeScript no Node](https://nodejs.org/api/typescript.html) e
[executor de testes do Node](https://nodejs.org/api/test.html).

### Dependências do lint

`eslint` e `eslint-config-expo` ficam em `devDependencies`, pois são ferramentas
de desenvolvimento. Elas precisam estar registradas no `package.json` e no
`package-lock.json` para que novas instalações consigam executar o lint.
A configuração existente usa `eslint/config`, disponível no ESLint 9.39.5 adotado aqui.

Na pasta `app/`, instale as dependências e execute o lint:

```powershell
npm.cmd install
npm.cmd run lint
```

O comando `npx.cmd expo lint` também pode ser usado.

## Get started

1. Install dependencies

   ```bash
   npm.cmd install
   ```

2. Start the app

   ```bash
   npx.cmd expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm.cmd run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
