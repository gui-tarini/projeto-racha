import assert from 'node:assert/strict';
import test from 'node:test';

import { ratearIgualmente } from '../src/domain/rateio-igualitario.ts';

test('divide 10000 centavos entre três pessoas conforme a Issue #2', () => {
  assert.deepEqual(ratearIgualmente(10000, ['ana', 'bruno', 'carla']), [
    { participanteId: 'ana', valorCentavos: 3334 },
    { participanteId: 'bruno', valorCentavos: 3333 },
    { participanteId: 'carla', valorCentavos: 3333 },
  ]);
});

test('divide igualmente quando não há resto', () => {
  assert.deepEqual(ratearIgualmente(10000, ['ana', 'bruno']), [
    { participanteId: 'ana', valorCentavos: 5000 },
    { participanteId: 'bruno', valorCentavos: 5000 },
  ]);
});

test('distribui vários centavos restantes na ordem recebida', () => {
  assert.deepEqual(ratearIgualmente(101, ['carla', 'ana', 'bruno']), [
    { participanteId: 'carla', valorCentavos: 34 },
    { participanteId: 'ana', valorCentavos: 34 },
    { participanteId: 'bruno', valorCentavos: 33 },
  ]);
});

test('atribui todo o total a uma única pessoa', () => {
  assert.deepEqual(ratearIgualmente(12345, ['ana']), [
    { participanteId: 'ana', valorCentavos: 12345 },
  ]);
});

test('aceita zero centavos e mantém todos os participantes', () => {
  assert.deepEqual(ratearIgualmente(0, ['ana', 'bruno']), [
    { participanteId: 'ana', valorCentavos: 0 },
    { participanteId: 'bruno', valorCentavos: 0 },
  ]);
});

test('aceita um total menor que a quantidade de participantes', () => {
  assert.deepEqual(ratearIgualmente(1, ['ana', 'bruno', 'carla']), [
    { participanteId: 'ana', valorCentavos: 1 },
    { participanteId: 'bruno', valorCentavos: 0 },
    { participanteId: 'carla', valorCentavos: 0 },
  ]);
});

test('preserva a soma exata e a diferença máxima de um centavo', () => {
  for (let total = 0; total <= 200; total++) {
    for (let quantidade = 1; quantidade <= 12; quantidade++) {
      const ids = Array.from({ length: quantidade }, (_, indice) => `p${indice}`);
      const parcelas = ratearIgualmente(total, ids);
      const valores = parcelas.map((parcela) => parcela.valorCentavos);

      assert.equal(parcelas.length, quantidade);
      assert.deepEqual(parcelas.map((parcela) => parcela.participanteId), ids);
      assert.equal(valores.reduce((soma, valor) => soma + valor, 0), total);
      assert.ok(valores.every((valor) => Number.isSafeInteger(valor) && valor >= 0));
      assert.ok(Math.max(...valores) - Math.min(...valores) <= 1);
    }
  }
});

test('preserva a soma no limite dos inteiros seguros', () => {
  for (const total of [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1]) {
    for (const quantidade of [1, 2, 3, 7, 100]) {
      const ids = Array.from({ length: quantidade }, (_, indice) => `p${indice}`);
      const valores = ratearIgualmente(total, ids).map((parcela) => parcela.valorCentavos);

      // BigInt faz uma conferência independente da soma, sem perda de precisão.
      assert.equal(valores.reduce((soma, valor) => soma + BigInt(valor), 0n), BigInt(total));
      assert.ok(valores.every((valor) => Number.isSafeInteger(valor) && valor >= 0));
      assert.ok(Math.max(...valores) - Math.min(...valores) <= 1);
    }
  }
});

test('não altera a entrada e repete o resultado para as mesmas entradas', () => {
  const ids = Object.freeze(['carla', 'ana', 'bruno']);
  const primeiraExecucao = ratearIgualmente(10000, ids);

  assert.deepEqual(ids, ['carla', 'ana', 'bruno']);
  assert.deepEqual(ratearIgualmente(10000, ids), primeiraExecucao);
  assert.notStrictEqual(ratearIgualmente(10000, ids), primeiraExecucao);
});

test('rejeita uma lista sem participantes', () => {
  assert.throws(() => ratearIgualmente(10000, []), {
    name: 'RangeError',
    message: 'É necessário ao menos um participante.',
  });
});

for (const total of [-1, -10000, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
  test(`rejeita o total inválido ${total}`, () => {
    assert.throws(() => ratearIgualmente(total, ['ana']), {
      name: 'RangeError',
      message: 'O total deve ser um inteiro seguro não negativo em centavos.',
    });
  });
}

test('não converte texto, null ou undefined em valor monetário', () => {
  for (const total of ['10000', null, undefined]) {
    assert.throws(() => ratearIgualmente(total, ['ana']), RangeError);
  }
});

test('rejeita IDs duplicados', () => {
  assert.throws(() => ratearIgualmente(10000, ['ana', 'bruno', 'ana']), {
    name: 'Error',
    message: 'Os IDs dos participantes não podem se repetir.',
  });
});

test('rejeita IDs vazios ou que não sejam texto', () => {
  for (const id of ['', '   ', '\t', 123, null, undefined]) {
    assert.throws(() => ratearIgualmente(10000, ['ana', id]), {
      name: 'TypeError',
      message: 'Cada participante deve ter um ID de texto não vazio.',
    });
  }
});

test('rejeita uma lista com posições vazias', () => {
  assert.throws(() => ratearIgualmente(10000, new Array(2)), TypeError);
});

test('rejeita participantes que não sejam uma lista', () => {
  for (const participantes of [null, undefined, 'ana', 3, {}]) {
    assert.throws(() => ratearIgualmente(10000, participantes), {
      name: 'TypeError',
      message: 'Os participantes devem ser uma lista de IDs.',
    });
  }
});
