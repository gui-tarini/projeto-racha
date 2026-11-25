import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cadastrarParticipante, consultarParticipantes, criarGrupo, obterParticipante,
  renomearGrupo, renomearParticipante,
} from '../src/domain/grupos.ts';

test('cria grupos independentes, cadastra e consulta membros sem compartilhar estado', () => {
  const primeiro = criarGrupo({ id: 'viagem', nome: 'Viagem' });
  const segundo = criarGrupo({ id: 'casa', nome: 'Casa' });
  const dados = { id: 'viajante', nome: 'Lia' };
  const atualizado = cadastrarParticipante(primeiro, dados);
  dados.nome = 'Outro nome';
  assert.deepEqual(consultarParticipantes(atualizado), [{ id: 'viajante', nome: 'Lia' }]);
  assert.equal(obterParticipante(atualizado, 'viajante').nome, 'Lia');
  assert.deepEqual(primeiro.participantes, []);
  assert.deepEqual(segundo.participantes, []);
  assert.throws(() => obterParticipante(segundo, 'viajante'), /não pertence/);
  assert.ok(Object.isFrozen(atualizado));
  assert.throws(() => atualizado.participantes.push(dados), TypeError);
  assert.throws(() => { atualizado.participantes[0].nome = 'Mutação'; }, TypeError);
});

test('nomes são editáveis sem mudar IDs nem versões anteriores', () => {
  const original = cadastrarParticipante(criarGrupo({ id: 'g', nome: 'Antes' }), { id: 'p', nome: 'Antes' });
  const atualizado = renomearParticipante(renomearGrupo(original, 'Depois'), 'p', 'Novo nome');
  assert.equal(atualizado.id, 'g');
  assert.equal(atualizado.nome, 'Depois');
  assert.deepEqual(atualizado.participantes, [{ id: 'p', nome: 'Novo nome' }]);
  assert.equal(original.nome, 'Antes');
  assert.equal(original.participantes[0].nome, 'Antes');
  assert.throws(() => renomearParticipante(original, 'inexistente', 'Nome'), /não pertence/);
});

test('rejeita IDs duplicados e dados de grupo/participante inválidos', () => {
  const grupo = cadastrarParticipante(criarGrupo({ id: 'g', nome: 'Nome' }), { id: 'p', nome: 'Pessoa' });
  assert.throws(() => cadastrarParticipante(grupo, { id: 'p', nome: 'Outra' }), /duplicado/);
  for (const valor of ['', '  ', null, undefined, 1]) {
    assert.throws(() => criarGrupo({ id: valor, nome: 'Nome' }), TypeError);
    assert.throws(() => criarGrupo({ id: 'g', nome: valor }), TypeError);
    assert.throws(() => cadastrarParticipante(grupo, { id: valor, nome: 'Nome' }), TypeError);
    assert.throws(() => cadastrarParticipante(grupo, { id: 'outro', nome: valor }), TypeError);
    assert.throws(() => renomearGrupo(grupo, valor), TypeError);
    assert.throws(() => renomearParticipante(grupo, 'p', valor), TypeError);
    assert.throws(() => obterParticipante(grupo, valor), TypeError);
  }
});

test('IDs são exatos e exclusivos dentro de cada grupo; nomes podem se repetir', () => {
  let grupo = criarGrupo({ id: 'g', nome: 'Grupo' });
  grupo = cadastrarParticipante(grupo, { id: '__proto__', nome: 'Mesmo nome' });
  grupo = cadastrarParticipante(grupo, { id: 'constructor', nome: 'Mesmo nome' });
  assert.equal(grupo.participantes.length, 2);
  const outro = cadastrarParticipante(criarGrupo({ id: 'outro', nome: 'Outro' }), grupo.participantes[0]);
  assert.equal(outro.participantes[0].id, '__proto__');
});
