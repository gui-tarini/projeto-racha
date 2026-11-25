import assert from 'node:assert/strict';
import test from 'node:test';

import { formatarCentavos, reaisParaCentavos } from '../src/features/valores.ts';

test('converte texto em centavos exatos com vírgula ou ponto, sem milhares', () => {
  for (const [entrada, esperado] of [
    ['100', 10000], ['100,00', 10000], ['0,01', 1], ['1.5', 150],
    ['0', 0], [' 002,03 ', 203], ['90071992547409,91', Number.MAX_SAFE_INTEGER],
  ]) assert.equal(reaisParaCentavos(entrada), esperado);
});

test('rejeita negativos, mais de duas casas, milhares e valores fora do limite', () => {
  for (const entrada of ['', ' ', '-1', '1,234', '1.000,00', '1,000.00', '1e3', 'R$ 10', 'NaN', '1,', '.5', '90071992547409,92']) {
    assert.throws(() => reaisParaCentavos(entrada));
  }
});

test('formata centavos, sinal, milhares e limite sem perder casas', () => {
  assert.equal(formatarCentavos(1), 'R$ 0,01');
  assert.equal(formatarCentavos(0), 'R$ 0,00');
  assert.equal(formatarCentavos(-123456), '−R$ 1.234,56');
  assert.equal(formatarCentavos(Number.MAX_SAFE_INTEGER), 'R$ 90.071.992.547.409,91');
  assert.throws(() => formatarCentavos(1.5));
});
