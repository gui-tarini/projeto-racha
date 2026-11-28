import assert from 'node:assert/strict';
import test from 'node:test';

import { ratearPorPercentual } from '../src/domain/rateio-percentual.ts';

function participantesComPesos(pesos) {
  return pesos.map((percentualPontosBase, indice) => ({
    participanteId: `p${indice}`,
    percentualPontosBase,
  }));
}

function valores(total, pesos) {
  return ratearPorPercentual(total, participantesComPesos(pesos))
    .map((parcela) => parcela.valorCentavos);
}

/** Confere propriedades financeiras sem repetir a ordenação do motor. */
function conferirRateio(total, participantes) {
  const parcelas = ratearPorPercentual(total, participantes);
  assert.deepEqual(parcelas.map((item) => item.participanteId), participantes.map((item) => item.participanteId));
  assert.equal(parcelas.reduce((soma, item) => soma + BigInt(item.valorCentavos), 0n), BigInt(total));

  const quotas = participantes.map((item, indice) => {
    const produto = BigInt(total) * BigInt(item.percentualPontosBase);
    const piso = produto / 10000n;
    const valor = parcelas[indice].valorCentavos;
    assert.ok(Number.isSafeInteger(valor) && valor >= 0);
    assert.ok(BigInt(valor) === piso || (produto % 10000n > 0n && BigInt(valor) === piso + 1n));
    if (item.percentualPontosBase === 0) assert.equal(valor, 0);
    return { resto: produto % 10000n, recebeuCentavo: BigInt(valor) > piso };
  });

  // Quem ganhou um centavo deve ter prioridade sobre todos que não ganharam.
  quotas.forEach((ganhador, indiceGanhador) => {
    if (!ganhador.recebeuCentavo) return;
    quotas.forEach((outro, indiceOutro) => {
      if (outro.recebeuCentavo) return;
      assert.ok(ganhador.resto > outro.resto
        || (ganhador.resto === outro.resto && indiceGanhador < indiceOutro));
    });
  });
}

test('divide R$ 100 em 50%, 30% e 20%, preservando IDs e ordem', () => {
  assert.deepEqual(ratearPorPercentual(10000, [
    { participanteId: 'ana', percentualPontosBase: 5000 },
    { participanteId: 'bruno', percentualPontosBase: 3000 },
    { participanteId: 'carla', percentualPontosBase: 2000 },
  ]), [
    { participanteId: 'ana', valorCentavos: 5000 },
    { participanteId: 'bruno', valorCentavos: 3000 },
    { participanteId: 'carla', valorCentavos: 2000 },
  ]);
});

test('representa percentuais com duas casas decimais em pontos-base', () => {
  assert.deepEqual(valores(10000, [3333, 3333, 3334]), [3333, 3333, 3334]);
  assert.deepEqual(valores(10000, [1250, 1, 8749]), [1250, 1, 8749]);
});

test('entrega o centavo ao maior resto, mesmo que esteja no fim da lista', () => {
  assert.deepEqual(valores(100, [3333, 3333, 3334]), [33, 33, 34]);
  assert.deepEqual(valores(1, [2000, 3000, 5000]), [0, 0, 1]);
});

test('prioriza o resto e não o maior percentual nem a maior parcela base', () => {
  assert.deepEqual(valores(3, [5000, 3000, 2000]), [1, 1, 1]);
});

test('distribui vários centavos restantes por maiores restos', () => {
  assert.deepEqual(valores(2, [3333, 3333, 3334]), [1, 0, 1]);
  assert.deepEqual(valores(7, [1000, 2000, 3000, 4000]), [1, 1, 2, 3]);
});

test('desempata pela ordem de entrada, sem ordenar alfabeticamente os IDs', () => {
  const participantes = [
    { participanteId: 'z', percentualPontosBase: 2500 },
    { participanteId: 'a', percentualPontosBase: 2500 },
    { participanteId: 'm', percentualPontosBase: 2500 },
    { participanteId: 'b', percentualPontosBase: 2500 },
  ];
  assert.deepEqual(ratearPorPercentual(2, participantes), [
    { participanteId: 'z', valorCentavos: 1 },
    { participanteId: 'a', valorCentavos: 1 },
    { participanteId: 'm', valorCentavos: 0 },
    { participanteId: 'b', valorCentavos: 0 },
  ]);
  assert.deepEqual(ratearPorPercentual(1, [...participantes].reverse()), [
    { participanteId: 'b', valorCentavos: 1 },
    { participanteId: 'm', valorCentavos: 0 },
    { participanteId: 'a', valorCentavos: 0 },
    { participanteId: 'z', valorCentavos: 0 },
  ]);
});

test('mantém participantes de 0% com zero, inclusive antes dos maiores restos', () => {
  assert.deepEqual(valores(1, [0, 5000, 0, 5000, 0]), [0, 1, 0, 0, 0]);
  assert.deepEqual(valores(Number.MAX_SAFE_INTEGER, [0, 10000, 0]), [0, Number.MAX_SAFE_INTEGER, 0]);
});

test('aceita despesa zero e atribui zero a todos os participantes', () => {
  assert.deepEqual(valores(0, [0, 3333, 3333, 3334]), [0, 0, 0, 0]);
});

test('atribui 100% a uma pessoa, do zero ao maior total seguro', () => {
  for (const total of [0, 1, 12345, Number.MAX_SAFE_INTEGER]) {
    assert.deepEqual(valores(total, [10000]), [total]);
  }
});

test('aceita mais participantes que centavos e pesos mínimos de um ponto-base', () => {
  const pesos = [0, ...Array(10000).fill(1)];
  const esperado = [0, 1, 1, 1, ...Array(9997).fill(0)];
  assert.deepEqual(valores(3, pesos), esperado);
});

test('calcula parcelas exatas no limite seguro, mesmo quando os produtos o excedem', () => {
  // Os restos são 5000, 3000 e 2000: o único centavo pendente vai aos 50%.
  assert.deepEqual(valores(Number.MAX_SAFE_INTEGER, [5000, 3000, 2000]), [
    4503599627370496, 2702159776422297, 1801439850948198,
  ]);
  assert.deepEqual(valores(Number.MAX_SAFE_INTEGER, [3333, 3333, 3334]), [
    3002099511605172, 3002099511605172, 3003000231530647,
  ]);
  assert.deepEqual(valores(Number.MAX_SAFE_INTEGER, [9999, 1]), [9006298534815517, 900719925474]);
});

test('conserva valores e respeita quotas e restos para todas as divisões em duas pessoas', () => {
  for (let peso = 0; peso <= 10000; peso++) {
    const participantes = participantesComPesos([peso, 10000 - peso]);
    for (const total of [1, 101, Number.MAX_SAFE_INTEGER]) {
      conferirRateio(total, participantes);
    }
  }
});

test('conserva centavos em combinações de três pessoas, incluindo zero e limites seguros', () => {
  for (let primeiro = 0; primeiro <= 10000; primeiro += 625) {
    for (let segundo = 0; segundo <= 10000 - primeiro; segundo += 625) {
      const participantes = participantesComPesos([primeiro, segundo, 10000 - primeiro - segundo]);
      for (const total of [0, 1, 2, 7, 99, 10000, Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER]) {
        conferirRateio(total, participantes);
      }
    }
  }
});

test('não altera nem congela as entradas e aceita listas e objetos congelados', () => {
  const participantes = participantesComPesos([2000, 3000, 5000]);
  const antes = structuredClone(participantes);
  ratearPorPercentual(7, participantes);
  assert.deepEqual(participantes, antes);
  assert.equal(Object.isFrozen(participantes), false);
  assert.ok(participantes.every((item) => !Object.isFrozen(item)));
  const congelados = Object.freeze(participantes.map((item) => Object.freeze(item)));
  assert.deepEqual(ratearPorPercentual(7, congelados), ratearPorPercentual(7, antes));
});

test('retorna parcelas novas e imutáveis, independentes de mudanças posteriores na entrada', () => {
  const participantes = participantesComPesos([5000, 5000]);
  const parcelas = ratearPorPercentual(3, participantes);
  participantes.reverse();
  participantes[0].participanteId = 'outro';
  participantes[0].percentualPontosBase = 0;
  assert.deepEqual(parcelas, [
    { participanteId: 'p0', valorCentavos: 2 },
    { participanteId: 'p1', valorCentavos: 1 },
  ]);
  assert.throws(() => { parcelas[0].valorCentavos = 99; }, TypeError);
  assert.throws(() => { parcelas.reverse(); }, TypeError);
});

test('produz resultados determinísticos e objetos independentes entre chamadas', () => {
  for (const pesos of [[2500, 2500, 2500, 2500], [3333, 3333, 3334], [0, 5000, 5000]]) {
    const participantes = participantesComPesos(pesos);
    const primeira = ratearPorPercentual(7, participantes);
    for (let repeticao = 0; repeticao < 10; repeticao++) {
      const proxima = ratearPorPercentual(7, participantes);
      assert.deepEqual(proxima, primeira);
      assert.notStrictEqual(proxima, primeira);
      assert.ok(proxima.every((item, indice) => item !== primeira[indice]));
    }
  }
});

test('compara IDs exatamente e preserva seus textos, como o motor igualitário', () => {
  const participantes = ['ana', ' ana ', 'ANA'].map((participanteId, indice) => ({
    participanteId, percentualPontosBase: [3333, 3333, 3334][indice],
  }));
  assert.deepEqual(ratearPorPercentual(1, participantes).map((item) => item.participanteId), ['ana', ' ana ', 'ANA']);
});

test('rejeita totais negativos, fracionários, não finitos, inseguros ou de tipo incorreto', () => {
  for (const total of [-1, 0.01, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1,
    Number.MIN_SAFE_INTEGER, '100', null, undefined, true, 1n, {}, Symbol('total')]) {
    assert.throws(() => ratearPorPercentual(total, participantesComPesos([10000])), {
      name: 'RangeError',
      message: 'O total deve ser um inteiro seguro não negativo em centavos.',
    });
  }
});

test('rejeita participantes fora de uma lista, inclusive objetos que parecem listas', () => {
  for (const participantes of [null, undefined, 'ana', 3, {}, true, new Set(), { length: 1 }]) {
    assert.throws(() => ratearPorPercentual(100, participantes), {
      name: 'TypeError',
      message: 'Os participantes devem ser uma lista de IDs com percentuais em pontos-base.',
    });
  }
});

test('rejeita lista vazia e posições ausentes mesmo quando o total é zero', () => {
  for (const total of [0, 100]) {
    assert.throws(() => ratearPorPercentual(total, []), RangeError);
    assert.throws(() => ratearPorPercentual(total, new Array(2)), TypeError);
    const incompleta = participantesComPesos([10000]);
    incompleta.length = 2;
    assert.throws(() => ratearPorPercentual(total, incompleta), TypeError);
  }
});

test('rejeita elementos que não sejam objetos de participante', () => {
  for (const participante of [null, undefined, 'ana', 42, true, [], 10000n]) {
    assert.throws(() => ratearPorPercentual(100, [participante]), {
      name: 'TypeError',
      message: 'Cada participante deve ser um objeto com ID e percentual em pontos-base.',
    });
  }
});

test('rejeita IDs ausentes, vazios ou de tipo incorreto', () => {
  for (const participanteId of ['', '   ', '\t\n', 123, null, undefined, {}, true, 1n]) {
    assert.throws(() => ratearPorPercentual(100, [{ participanteId, percentualPontosBase: 10000 }]), {
      name: 'TypeError',
      message: 'Cada participante deve ter um ID de texto não vazio.',
    });
  }
});

test('rejeita IDs duplicados inclusive em participantes de 0%', () => {
  for (const pesos of [[5000, 5000], [10000, 0]]) {
    assert.throws(() => ratearPorPercentual(100, pesos.map((percentualPontosBase) => ({
      participanteId: 'ana', percentualPontosBase,
    }))), {
      name: 'Error',
      message: 'Os IDs dos participantes não podem se repetir.',
    });
  }
});

test('rejeita pesos negativos, fracionários, acima de 100% e de tipo incorreto', () => {
  for (const percentualPontosBase of [-1, 0.5, 3333.33, 10001, NaN, Infinity, -Infinity,
    Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, '10000', null, undefined, true, 10000n, {}]) {
    assert.throws(() => ratearPorPercentual(100, [{ participanteId: 'ana', percentualPontosBase }]), {
      name: 'RangeError',
      message: 'Cada percentual deve ser um inteiro entre 0 e 10000 pontos-base.',
    });
  }
});

test('exige soma exatamente 100% mesmo com despesa zero, sem tolerância nem normalização', () => {
  for (const pesos of [[0], [0, 0], [3333, 3333, 3333], [5000, 5001], [10000, 10000], [50, 30, 20]]) {
    for (const total of [0, 100]) {
      assert.throws(() => ratearPorPercentual(total, participantesComPesos(pesos)), {
        name: 'RangeError',
        message: 'A soma dos percentuais deve ser exatamente 10000 pontos-base (100%).',
      });
    }
  }
});

test('não altera entradas quando a validação falha', () => {
  const participantes = participantesComPesos([5000, 4999]);
  const antes = structuredClone(participantes);
  assert.throws(() => ratearPorPercentual(100, participantes), RangeError);
  assert.deepEqual(participantes, antes);
  assert.equal(Object.isFrozen(participantes), false);
  assert.ok(participantes.every((item) => !Object.isFrozen(item)));
});
