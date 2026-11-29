import assert from 'node:assert/strict';
import test from 'node:test';

import { DISTANCIA_RASGO, progressoDoRasgo, rasgou } from '../src/features/rasgo.ts';

test('o rasgo vale para os dois lados e só confirma a partir da metade', () => {
  const metade = DISTANCIA_RASGO / 2;
  assert.equal(progressoDoRasgo(0), 0);
  assert.equal(progressoDoRasgo(-metade), 0.5);
  assert.equal(progressoDoRasgo(DISTANCIA_RASGO * 3), 1);
  assert.equal(rasgou(0), false);
  assert.equal(rasgou(metade - 1), false);
  assert.equal(rasgou(-(metade - 1)), false);
  assert.equal(rasgou(metade), true);
  assert.equal(rasgou(-metade), true);
});
