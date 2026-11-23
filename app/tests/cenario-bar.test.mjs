import assert from 'node:assert/strict';
import test from 'node:test';

import { ratearIgualmente } from '../src/domain/rateio-igualitario.ts';

// Apoio à conferência do cenário; não implementa o saldo nem o modelo de despesas.
function somarConsumoPorParticipante(rateios) {
  const totais = new Map();

  for (const parcelas of rateios) {
    for (const { participanteId, valorCentavos } of parcelas) {
      totais.set(participanteId, (totais.get(participanteId) ?? 0) + valorCentavos);
    }
  }

  return Object.fromEntries(totais);
}

function conferirTotal(parcelas, totalCentavos) {
  assert.equal(
    parcelas.reduce((total, parcela) => total + parcela.valorCentavos, 0),
    totalCentavos,
  );
}

test('cenário do bar: duas despesas de 10000 geram consumo de 7500, 7500, 2500 e 2500', () => {
  const presentes = ['ana', 'bruno'];
  // A seleção confirmada da despesa é independente da lista de presença.
  const consumidoresPrimeiraDespesa = [...presentes];
  const primeiroRateio = ratearIgualmente(10000, consumidoresPrimeiraDespesa);

  assert.deepEqual(primeiroRateio, [
    { participanteId: 'ana', valorCentavos: 5000 },
    { participanteId: 'bruno', valorCentavos: 5000 },
  ]);

  // Carla e Diego chegam somente depois da primeira despesa.
  presentes.push('carla', 'diego');
  const consumidoresSegundaDespesa = [...presentes];
  const segundoRateio = ratearIgualmente(10000, consumidoresSegundaDespesa);

  assert.deepEqual(segundoRateio, [
    { participanteId: 'ana', valorCentavos: 2500 },
    { participanteId: 'bruno', valorCentavos: 2500 },
    { participanteId: 'carla', valorCentavos: 2500 },
    { participanteId: 'diego', valorCentavos: 2500 },
  ]);
  assert.deepEqual(somarConsumoPorParticipante([primeiroRateio, segundoRateio]), {
    ana: 7500,
    bruno: 7500,
    carla: 2500,
    diego: 2500,
  });
  conferirTotal(primeiroRateio, 10000);
  conferirTotal(segundoRateio, 10000);
  conferirTotal([...primeiroRateio, ...segundoRateio], 20000);

  // Uma consulta posterior usa a seleção da despesa, sem incluir novas chegadas.
  assert.deepEqual(consumidoresPrimeiraDespesa, ['ana', 'bruno']);
  assert.deepEqual(ratearIgualmente(10000, consumidoresPrimeiraDespesa), primeiroRateio);
});

test('variação: uma pessoa presente pode ficar fora da seleção de consumo', () => {
  const primeiroRateio = ratearIgualmente(10000, ['ana', 'bruno']);
  const presentes = ['ana', 'bruno', 'carla', 'diego'];
  // Seleção manual de exemplo: Diego está presente, mas não consome esta despesa.
  const consumidoresConfirmados = presentes.filter((id) => id !== 'diego');
  const segundoRateio = ratearIgualmente(10000, consumidoresConfirmados);

  assert.deepEqual(segundoRateio, [
    { participanteId: 'ana', valorCentavos: 3334 },
    { participanteId: 'bruno', valorCentavos: 3333 },
    { participanteId: 'carla', valorCentavos: 3333 },
  ]);
  assert.deepEqual(presentes, ['ana', 'bruno', 'carla', 'diego']);
  assert.deepEqual(somarConsumoPorParticipante([primeiroRateio, segundoRateio]), {
    ana: 8334,
    bruno: 8333,
    carla: 3333,
  });
  conferirTotal([...primeiroRateio, ...segundoRateio], 20000);
});

test('variação: duas despesas com resto preservam os centavos e a ordem confirmada', () => {
  const primeiroRateio = ratearIgualmente(10001, ['ana', 'bruno']);
  const segundoRateio = ratearIgualmente(10001, ['ana', 'bruno', 'carla', 'diego']);

  assert.deepEqual(primeiroRateio, [
    { participanteId: 'ana', valorCentavos: 5001 },
    { participanteId: 'bruno', valorCentavos: 5000 },
  ]);
  assert.deepEqual(segundoRateio, [
    { participanteId: 'ana', valorCentavos: 2501 },
    { participanteId: 'bruno', valorCentavos: 2500 },
    { participanteId: 'carla', valorCentavos: 2500 },
    { participanteId: 'diego', valorCentavos: 2500 },
  ]);
  assert.deepEqual(somarConsumoPorParticipante([primeiroRateio, segundoRateio]), {
    ana: 7502,
    bruno: 7500,
    carla: 2500,
    diego: 2500,
  });
  conferirTotal(primeiroRateio, 10001);
  conferirTotal(segundoRateio, 10001);
  conferirTotal([...primeiroRateio, ...segundoRateio], 20002);
});
