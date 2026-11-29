# Racha

**A conta é de todo mundo. A confusão não precisa ser.**

O **Racha** é um aplicativo mobile para organizar e dividir despesas entre amigos, colegas e grupos. Seja em um bar, uma viagem, uma república ou um encontro, a proposta é tornar mais simples entender **quem pagou, quanto cada pessoa consumiu e quem ainda deve para quem**.

Mais do que dividir uma conta, queremos facilitar os acertos financeiros que fazem parte da convivência.

> **Status do projeto:** MVP em desenvolvimento e validação. O projeto começou em um hackathon e continua evoluindo como produto independente.

---

## O problema

Dividir despesas parece simples até várias pessoas começarem a pagar coisas diferentes.

Imagine uma viagem entre quatro amigos:

- Uma pessoa paga o mercado.
- Outra abastece o carro.
- Uma terceira paga o restaurante.
- Alguém participa apenas de parte das atividades.
- No final, ninguém sabe exatamente quem deve para quem.

Planilhas, calculadoras e mensagens no grupo podem resolver parte do problema, mas exigem organização constante e frequentemente geram dúvidas.

O Racha nasceu para simplificar esse processo.

## Nossa solução

O Racha organiza as despesas em grupos e sessões, registra quem pagou e quem participou de cada gasto e calcula automaticamente os saldos.

Em vez de fazer várias contas manualmente, o usuário encontra uma visão consolidada das despesas e sugestões de como acertar os valores.

**O Racha não movimenta dinheiro. Ele ajuda as pessoas a entender e organizar os seus acertos.**

## Funcionalidades

### Grupos e sessões

- Criação de grupos com múltiplos participantes.
- Organização de despesas em sessões, como rolês, viagens e encontros.
- Registro de entrada e saída de participantes.
- Histórico de sessões encerradas.
- Controle de acompanhantes vinculados a participantes.

### Gestão de despesas

- Registro do valor, descrição e responsável pelo pagamento.
- Seleção das pessoas que participaram de cada despesa.
- Divisão igualitária entre os consumidores selecionados.
- Distribuição precisa dos centavos residuais.
- Cálculo automático de quanto cada participante pagou e consumiu.

### Acertos financeiros

- Visualização de quem deve e quem tem valores a receber.
- Consolidação de despesas de diferentes sessões de um mesmo grupo.
- Sugestões de transferências entre participantes.
- Pagamentos parciais ou integrais informados manualmente.
- Confirmação de recebimento pelo participante.
- Histórico de pagamentos e ajustes.
- Atualização dos saldos após confirmações.

### Acerto Flexível

Nem sempre uma dívida de R$ 33,33 precisa resultar em uma transferência exatamente desse valor.

O Racha oferece duas formas de visualizar as sugestões:

| Modo | Exemplo |
|---|---|
| **Exato** | R$ 33,33 |
| **Leve** | Sugestão de R$ 33,00, mantendo R$ 0,33 pendentes |

O modo Leve oferece valores arredondados, mas preserva a dívida original e apresenta explicitamente qualquer diferença.

Nenhum arredondamento é considerado pagamento ou perdão automático.

### Menos transferências

O Racha também possui um motor de otimização que busca reduzir a quantidade de transferências necessárias para acertar as contas de um grupo.

Quando existe uma alternativa com menos transferências, o aplicativo pode apresentar um plano simplificado sem alterar os valores efetivamente devidos.

### Persistência local

Os grupos, despesas e registros financeiros são armazenados em SQLite no próprio aparelho.

Isso permite recuperar os dados ao fechar e reabrir o aplicativo, sem exigir uma conta online ou um servidor para o funcionamento atual.

---

## Tecnologias

O projeto utiliza uma arquitetura modular, separando as regras financeiras da interface e da persistência.

| Tecnologia | Utilização |
|---|---|
| React Native | Desenvolvimento da interface mobile |
| Expo | Ambiente de desenvolvimento e execução |
| Expo Router | Navegação entre telas |
| TypeScript | Implementação tipada da aplicação |
| SQLite | Persistência local de dados |
| Node.js | Execução de testes e ferramentas |

### Organização do repositório

```text
racha/
├── app/
│   ├── src/
│   │   ├── app/          # Telas e navegação
│   │   ├── components/   # Componentes reutilizáveis
│   │   ├── domain/       # Regras financeiras
│   │   ├── features/     # Funcionalidades e estado
│   │   ├── data/         # Persistência SQLite
│   │   └── ui/           # Elementos visuais
│   ├── tests/            # Testes automatizados
│   └── package.json
└── docs/                 # Arquitetura e documentação
```

O núcleo financeiro é independente do React Native, permitindo testar cálculos e regras sem depender da interface.

---

## Como executar

### Pré-requisitos

- Node.js 24.12 ou superior.
- npm.
- Expo Go compatível com o Expo SDK 58.
- Um dispositivo compatível para testar o aplicativo.

### Instalação

Clone o repositório:

```bash
git clone https://github.com/gui-tarini/projeto-racha.git
cd projeto-racha/app
```

Instale as dependências:

```bash
npm ci
```

Inicie o Expo:

```bash
npx expo start
```

Abra o projeto no Expo Go utilizando o QR Code exibido no terminal.

**Observação:** o MVP foi desenvolvido com foco na experiência mobile. O funcionamento nativo, incluindo SQLite, deve ser validado em um dispositivo compatível.

### Executando os testes

Dentro da pasta `app`:

```bash
npm test
npx tsc --noEmit
npm run lint
```

Os testes cobrem regras de rateio, cálculos de saldos, pagamentos, otimização de transferências e persistência.

---

## Arquitetura e princípios

O desenvolvimento do Racha segue alguns princípios:

**Precisão financeira:** valores são processados em centavos inteiros, evitando problemas comuns de arredondamento com números decimais.

**Transparência:** sugestões de pagamentos são diferentes de pagamentos efetivamente registrados. O aplicativo não apresenta confirmações manuais como comprovações bancárias.

**Separação de responsabilidades:** domínio financeiro, interface e persistência são implementados em módulos independentes.

**Evolução incremental:** as funcionalidades são desenvolvidas e verificadas por etapas, com documentação, testes e controle de versão.

**Experiência acessível:** buscamos uma interface intuitiva, com linguagem simples e informações financeiras compreensíveis.

## Limitações atuais

O Racha ainda está em desenvolvimento. A versão atual possui limitações importantes:

- Os dados são armazenados localmente, sem sincronização entre aparelhos.
- Não existe autenticação remota de participantes.
- Confirmações financeiras são manuais e baseadas na confiança entre as pessoas.
- O aplicativo não processa Pix, transferências ou pagamentos.
- Não há verificação bancária ou fiscal de comprovantes.
- Funcionalidades como divisão percentual e dependentes ainda não fazem parte do fluxo principal implementado.

Essas limitações fazem parte do escopo atual do MVP e orientam as próximas etapas do projeto.

## Próximos passos

Nossa visão é evoluir o Racha de um organizador de despesas para uma experiência mais completa de gestão financeira compartilhada.

Entre as possibilidades de evolução estão:

- Sincronização de grupos entre dispositivos.
- Contas e identificação de usuários.
- Controles mais flexíveis de privacidade.
- Divisão personalizada e percentual.
- Gestão de dependentes.
- Melhoria contínua da experiência mobile.
- Recursos adicionais de automação financeira.

Esses itens representam possibilidades futuras, não funcionalidades já disponíveis.

---

## Sobre o projeto

O Racha começou como um projeto desenvolvido em dupla para um hackathon.

A proposta inicial era construir uma solução funcional de divisão de despesas. Durante o desenvolvimento, o projeto evoluiu para explorar questões mais amplas sobre experiência do usuário, transparência financeira, confiança e organização de gastos compartilhados.

O projeto segue em desenvolvimento, com foco em construir uma solução útil para situações reais do cotidiano brasileiro.

## Documentação

Para conhecer as decisões técnicas e as regras implementadas, consulte os documentos do repositório:

- [Arquitetura](docs/ARQUITETURA.md)
- [Acerto Flexível](docs/ACERTO_FLEXIVEL.md)
- [Pagamentos e ajustes](docs/PAGAMENTOS_E_AJUSTES.md)
- [Otimização de transferências](docs/OTIMIZACAO_TRANSFERENCIAS.md)
- [Persistência local](docs/PERSISTENCIA_LOCAL.md)
- [Guia técnico do aplicativo](app/README.md)

---

**Racha — Dividir despesas deveria ser a parte fácil.**