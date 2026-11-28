import assert from 'node:assert/strict';
import test from 'node:test';

import { acompanhantesNasContas, nomesFrequentes, resumoPessoas } from '../src/components/pessoas.ts';

const pessoas = (...nomes) => nomes.map((nome, indice) => ({ id: `p${indice}`, nome }));

test('acompanhantes são somados à parte, sem virar pessoas', () => {
  assert.equal(resumoPessoas([]), '0 pessoas');
  assert.equal(resumoPessoas(pessoas('Ana')), '1 pessoa');
  assert.equal(resumoPessoas([{ id: 'a', nome: 'Ana', acompanhantes: 2 }, { id: 'b', nome: 'Bia' }]), '2 pessoas · +2 acomp.');
});

test('o sinal no acerto vem das cotas lançadas', () => {
  const contas = [
    { consumidoresIds: ['a', 'b'], cotas: [2, 1] },
    { consumidoresIds: ['b', 'a'], cotas: [1, 3] },
    { consumidoresIds: ['a'] },
  ];
  assert.equal(acompanhantesNasContas(contas, 'a'), 2);
  assert.equal(acompanhantesNasContas(contas, 'b'), 0);
  assert.equal(acompanhantesNasContas(contas, 'ausente'), 0);
});

test('atalhos vêm de outros rolês, por frequência e depois pelo mais novo', () => {
  const grupos = [
    { id: 'a', participantes: pessoas('Bia', 'Teo', 'Acompanhante de Teo') },
    { id: 'b', participantes: pessoas('teo', 'Lia', 'Lia') },
    { id: 'atual', participantes: pessoas('Gui') },
    { id: 'c', participantes: pessoas('Gui', 'Edu') },
  ];
  assert.deepEqual(nomesFrequentes(grupos, 'atual'), ['teo', 'Edu', 'Lia', 'Bia']);
  assert.deepEqual(nomesFrequentes(grupos, 'atual', 2), ['teo', 'Edu']);
  assert.deepEqual(nomesFrequentes([{ id: 'atual', participantes: [] }], 'atual'), []);
});
