import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularAcertosDaDespesa } from '../src/domain/acertos-da-despesa.ts';

test('calcula os acertos da pizzaria usando a parte assumida por Bruno', () => {
  assert.deepEqual(calcularAcertosDaDespesa({
    totalCentavos: 15600,
    pagador: 'Gui',
    consumidores: ['Gui', 'Bruno', 'Lia', 'Bia'],
    partesAssumidas: { Bia: 'Bruno' },
  }), [
    { quemPaga: 'Bruno', quemRecebe: 'Gui', valorCentavos: 7800, partes: ['Bruno', 'Bia'] },
    { quemPaga: 'Lia', quemRecebe: 'Gui', valorCentavos: 3900, partes: ['Lia'] },
  ]);
});

test('preserva os centavos residuais quando o pagador não consome', () => {
  const acertos = calcularAcertosDaDespesa({
    totalCentavos: 5,
    pagador: 'Gui',
    consumidores: ['Bruno', 'Lia'],
    partesAssumidas: {},
  });
  assert.deepEqual(acertos.map(acerto => acerto.valorCentavos), [3, 2]);
});

test('omite acertos de valor zero e partes assumidas pelo próprio pagador', () => {
  assert.deepEqual(calcularAcertosDaDespesa({
    totalCentavos: 1,
    pagador: 'Gui',
    consumidores: ['Bia', 'Lia'],
    partesAssumidas: { Bia: 'Gui' },
  }), []);
});
