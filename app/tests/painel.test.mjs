import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { cadastrarParticipante, criarGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao, iniciarSessao } from '../src/domain/sessoes.ts';
import { situacaoDoGrupo, statusDoGrupo } from '../src/features/painel.ts';

// Meio-dia UTC: a data local é a mesma no fuso do Brasil usado pela equipe.
const T0 = '2026-11-26T12:00:00.000Z';

function grupo(id) {
  let g = criarGrupo({ id, nome: `Grupo ${id}` });
  for (const nome of ['Ana', 'Bia', 'Caio']) g = cadastrarParticipante(g, { id: nome, nome });
  return g;
}

function comDespesa(g, valorCentavos, consumidoresIds = ['Ana', 'Bia', 'Caio']) {
  return registrarDespesa(iniciarSessao(g, { id: 's', nome: 'Pizza', inicioEm: T0 }), {
    id: 'd', sessaoId: 's', descricao: 'Pizza', valorCentavos, ocorridaEm: T0, pagadorId: 'Ana', consumidoresIds,
  });
}

test('situação do grupo: sem despesas, acertado e pendente', () => {
  assert.deepEqual(situacaoDoGrupo(grupo('g')), { tipo: 'sem-despesas' });
  assert.deepEqual(situacaoDoGrupo(comDespesa(grupo('g'), 1000, ['Ana'])), { tipo: 'acertado' });
  // 10,00 entre três: Ana fica com 3,34 e os outros devem 3,33 cada.
  assert.deepEqual(situacaoDoGrupo(comDespesa(grupo('g'), 1000)), { tipo: 'pendente', valorCentavos: 666 });
});

test('status do grupo conta dias de calendário desde a última sessão', () => {
  assert.equal(statusDoGrupo(grupo('g'), new Date(T0)), 'sem sessão ainda');
  const aberta = comDespesa(grupo('g'), 100);
  assert.equal(statusDoGrupo(aberta, new Date(T0)), 'sessão aberta agora');
  const fechada = encerrarSessao(aberta, 's', T0);
  assert.equal(statusDoGrupo(fechada, new Date(T0)), 'última sessão hoje');
  assert.equal(statusDoGrupo(fechada, new Date('2026-11-27T12:00:00.000Z')), 'última sessão ontem');
  assert.equal(statusDoGrupo(fechada, new Date('2026-11-28T12:00:00.000Z')), 'última sessão há 2 dias');
  // Relógio do aparelho atrasado não gera número negativo.
  assert.equal(statusDoGrupo(fechada, new Date('2026-11-20T12:00:00.000Z')), 'última sessão hoje');
});
