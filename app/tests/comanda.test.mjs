import assert from 'node:assert/strict';
import test from 'node:test';

import { comanda, corAvatar, iniciais } from '../src/constants/comanda.ts';
import { color, radius } from '../src/constants/racha.ts';

test('medidas do recibo seguem o manual v2.0', () => {
  assert.equal(radius.receipt, 8);
  assert.deepEqual(comanda.picotado, { traco: 4, vao: 4 });
  assert.equal(comanda.sombra.boxShadow, `2px 3px 0px ${color.ink}`);
  assert.ok(comanda.alvoMinimo >= 48);
  assert.ok(comanda.movimento.pressaoMs <= 90);
  assert.ok(comanda.movimento.expansaoMs <= 160);
});

test('iniciais usam até duas letras, sem espaços nas pontas e sem cortar emoji', () => {
  assert.equal(iniciais('Gui'), 'GU');
  assert.equal(iniciais('  bia '), 'BI');
  assert.equal(iniciais('Zé'), 'ZÉ');
  assert.equal(iniciais('A'), 'A');
  assert.equal(iniciais('😀Lia'), '😀L');
  assert.equal(iniciais('   '), '');
  assert.equal(iniciais('Águas', 1), 'Á');
  assert.equal(iniciais('😀Lia', 1), '😀');
});

test('cor do avatar é estável por nome e sempre vem da paleta', () => {
  assert.equal(corAvatar('Lia'), corAvatar(' Lia '));
  for (const nome of ['Gui', 'Bia', 'Lia', 'Teo', '😀', '']) {
    assert.ok(comanda.avatares.includes(corAvatar(nome)), nome);
  }
});
