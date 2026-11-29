# Acerto Flexível — Issue #17

## Objetivo e estado atual
Esta primeira entrega implementa o motor puro de propostas em `app/src/domain/acerto-flexivel.ts` **e a integração à tela Quem paga quem**. **Os valores exatos permanecem inalterados** e o módulo não registra pagamento, quitação, crédito, perdão nem transferência bancária. As Issues #18 e #19 permanecem futuras.

## Contrato
```ts
import { sugerirAcertos } from '../app/src/domain/financeiro.ts';
import { sugerirPagamentosFlexiveis } from '../app/src/domain/acerto-flexivel.ts';

const exatas = sugerirAcertos(grupo);
const propostas = sugerirPagamentosFlexiveis(exatas, 'leve');
const semArredondamento = sugerirPagamentosFlexiveis(exatas); // exato é o padrão
```

`sugerirPagamentosFlexiveis(sugestoesExatas, modalidade?: 'exato' | 'leve')` recebe transferências exatas positivas, com IDs de grupo, origem, destino e valor em centavos inteiros seguros. Retorna array imutável com as referências preservadas e, por transferência:

| Campo | Significado |
| --- | --- |
| `valorExatoCentavos` | Dívida real, preservada |
| `valorRecomendadoCentavos` | Proposta arredondada |
| `diferencaPendenteCentavos` | Quanto ainda faltaria se a pessoa pagasse apenas a proposta |
| `excedenteSugeridoCentavos` | Quanto a proposta **excede** a dívida original |
| `modalidade` | Escolha: `exato` ou `leve` |

**Invariante:** `valorRecomendadoCentavos + diferencaPendenteCentavos = valorExatoCentavos + excedenteSugeridoCentavos`. O excedente é apenas informativo: não cria saldo a favor, crédito, pagamento ou dívida nova.

## Modos
- **Exato (padrão):** recomendado = devido; pendência e excedente zero.
- **Leve (real mais próximo):** arredonda ao real inteiro mais próximo, usando somente aritmética em centavos. Com resto de **0 a 49 centavos**, desce. Com resto de **50 a 99 centavos**, sobe, inclusive o empate exato de 50 centavos.
- **Exceção para valores pequenos:** de R$ 0,01 até R$ 0,49, mantém o valor exato para não recomendar zero.
- **Exceção para limite numérico:** se subir ultrapassaria `Number.MAX_SAFE_INTEGER`, mantém o exato em vez de produzir número inseguro.
- Nenhuma proposta altera dados financeiros, nem há tolerância acumulada por grupo. O arredondamento pode produzir valor maior que a dívida, mas **somente como sugestão explícita**, nunca cobrança obrigatória.

| Exato | Recomendado no modo leve | Ainda faltaria | Excedente sugerido |
| --- | --- | --- | --- |
| R$ 33,33 | R$ 33,00 | R$ 0,33 | R$ 0,00 |
| R$ 33,49 | R$ 33,00 | R$ 0,49 | R$ 0,00 |
| R$ 33,50 | R$ 34,00 | R$ 0,00 | R$ 0,50 |
| R$ 33,99 | R$ 34,00 | R$ 0,00 | R$ 0,01 |
| R$ 0,49 | R$ 0,49 | R$ 0,00 | R$ 0,00 |
| R$ 0,50 | R$ 1,00 | R$ 0,00 | R$ 0,50 |
| R$ 1,00 | R$ 1,00 | R$ 0,00 | R$ 0,00 |

## Validações e segurança
- A lista pode estar vazia; outro tipo de entrada é rejeitado. Itens inválidos e buracos em arrays são rejeitados.
- IDs devem ser textos não vazios, com origem diferente de destino.
- Transferências devem ter valor positivo, `number` inteiro seguro; modalidades desconhecidas são rejeitadas.
- Resultados não modificam nem congelam entradas; saída usa `Object.freeze` e é determinística.
- O modo Leve nunca sugere zero ou valor negativo, nem permite overflow.
- Diferenças pendentes e excedentes são informativos. Como o sistema ainda não confirma pagamentos, **não mostrar `excedenteSugeridoCentavos` como dinheiro pago a mais ou crédito registrado**.

### Interface implementada (revisão no iPhone pendente)
A tela `app/src/app/grupos/[grupoId]/resumo.tsx` oferece **Exato — com centavos** (padrão) e **Leve — valores arredondados**, usando botões acessíveis com seleção visível. No modo Leve, `LinhaAcertoFlexivel` destaca a sugestão, mostra a dívida exata e a diferença pendente ou excedente sugerido. Exemplos:

- “Sugestão R$ 33 — valor exato R$ 33,33; faltariam R$ 0,33 se pagasse a sugestão.”
- “Sugestão R$ 34 — valor exato R$ 33,99; R$ 0,01 acima do valor devido, apenas se a pessoa concordar.”

O compartilhamento pelo recurso nativo do telefone usa o modo selecionado e explicita pendências e excedentes, sem afirmar quitação. A seleção é estado local da tela; não é salva no SQLite. Os saldos individuais exibidos permanecem exatos, independentemente da escolha.

## Cenário com três pessoas
Uma conta de R$ 100 entre Ana (pagadora), Bruno e Carla continua com consumo de 3334, 3333 e 3333 centavos. Os acertos exatos permanecem de 3333 centavos para cada devedor; o modo leve sugere 3300 para cada um, com pendência hipotética de 33 centavos por devedor. Saldos, despesas, parcelas e persistência não mudam.

## Arquivos alterados
- `app/src/domain/acerto-flexivel.ts`: motor de sugestões com arredondamento ao real mais próximo, pendência e excedente explícitos.
- `app/tests/acerto-flexivel.test.mjs`: exemplos de 49/50 centavos, 33,99, dívidas pequenas, limites, conservação, determinismo, entradas inválidas, invariantes e integração com domínio existente.
- `app/src/features/comanda.ts`: adapta os acertos exatos para a tela e gera texto de compartilhamento conforme a modalidade.
- `app/src/ui/recibo.tsx`: apresenta sugestão, valor exato e diferenças com rótulos acessíveis.
- `app/src/app/grupos/[grupoId]/resumo.tsx`: alternância Exato/Leve e compartilhamento do modo selecionado.
- `docs/ACERTO_FLEXIVEL.md`: contrato e comportamento.

## Verificação
Executar em `app/`:
```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
```
A validação registrada anteriormente (150 testes, TypeScript e lint aprovados em 28/11/2026) refere-se **à regra anterior de arredondamento sempre para baixo**. O novo arredondamento e a interface **ainda precisam de execução dos testes, checagem de TypeScript, lint e validação no iPhone**; não afirmar aprovação sem essas verificações. Foram adicionados testes de integração à comanda e de texto compartilhado. Nenhum dispositivo foi testado por esta alteração remota.

## Sequência
Após validar a integração visual e automatizada, revisar e concluir a Issue #17. Issue #18 contemplará pagamentos, confirmações e ajustes; Issue #19 contemplará otimização de transferências. O rateio percentual da branch separada permanece congelado.
