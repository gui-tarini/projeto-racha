import assert from 'node:assert/strict';
import test from 'node:test';

import { nomeAcompanhante, nomesFrequentes, sinaisDePessoa } from '../src/components/pessoas.ts';

const pessoas = (...nomes) => nomes.map((nome, indice) => ({ id: `p${indice}`, nome }));
const sinais = (lista) => lista.map((p) => sinaisDePessoa(lista, p));

test('nome de acompanhante não repete um já cadastrado', () => {
  assert.equal(nomeAcompanhante(' Ana ', pessoas('Ana')), 'Acompanhante de Ana');
  assert.equal(nomeAcompanhante('Ana', pessoas('Ana', 'acompanhante de ana')), 'Acompanhante 2 de Ana');
  assert.equal(nomeAcompanhante('Ana', pessoas('Ana', 'Acompanhante de Ana', 'Acompanhante 2 de Ana')), 'Acompanhante 3 de Ana');
});

test('sinais ligam titular e acompanhantes pelo nome', () => {
  assert.deepEqual(sinais(pessoas('Ana', 'Acompanhante de Ana', 'Acompanhante 2 de Ana', 'Bia')), [
    { dependente: false, acompanhantes: 2 },
    { dependente: true, acompanhantes: 0 },
    { dependente: true, acompanhantes: 0 },
    { dependente: false, acompanhantes: 0 },
  ]);
});

test('sem titular, ou com titulares homônimos, nenhum vínculo é sugerido', () => {
  for (const lista of [pessoas('Aninha', 'Acompanhante de Ana'), pessoas('Ana', 'ana', 'Acompanhante de Ana')]) {
    assert.ok(sinais(lista).every((s) => !s.dependente && s.acompanhantes === 0));
  }
  assert.deepEqual(sinais([]), []);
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
