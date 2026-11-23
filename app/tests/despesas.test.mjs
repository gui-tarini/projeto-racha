import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa, sugerirConsumidores } from '../src/domain/despesas.ts';
import { ratearIgualmente } from '../src/domain/rateio-igualitario.ts';
import { encerrarSessao, registrarEntrada, registrarSaida } from '../src/domain/sessoes.ts';
import { criarContexto, dadosDespesa, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';

test('pagador pode não consumir nem estar presente; seleção confirmada independe da sugestão', () => {
  let grupo = criarContexto();
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p3', INICIO);
  assert.deepEqual(sugerirConsumidores(grupo, SESSAO_ID, DEPOIS), ['p2', 'p3']);
  const atualizado = registrarDespesa(grupo, dadosDespesa({ consumidoresIds: ['p3', 'p4'] }));
  assert.equal(atualizado.despesas[0].pagadorId, 'p1');
  assert.equal(atualizado.despesas[0].grupoId, grupo.id);
  assert.deepEqual(atualizado.despesas[0].consumidoresIds, ['p3', 'p4']);
  assert.deepEqual(atualizado.despesas[0].parcelas, ratearIgualmente(103, ['p3', 'p4']));
  assert.deepEqual(grupo.despesas, []);
});

test('seleção, parcelas e versões confirmadas resistem a mutações e mudanças de presença', () => {
  let grupo = criarContexto();
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
  const dados = dadosDespesa({ consumidoresIds: ['p2'] });
  grupo = registrarDespesa(grupo, dados);
  const confirmada = grupo.despesas[0];
  dados.consumidoresIds.push('p3');
  dados.valorCentavos = 999;
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p3', DEPOIS);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', FIM);
  assert.deepEqual(sugerirConsumidores(grupo, SESSAO_ID, FIM), ['p3']);
  assert.strictEqual(grupo.despesas[0], confirmada);
  assert.deepEqual(confirmada.parcelas, [{ participanteId: 'p2', valorCentavos: 103 }]);
  assert.throws(() => confirmada.consumidoresIds.push('p4'), TypeError);
  assert.throws(() => { confirmada.parcelas[0].valorCentavos = 0; }, TypeError);
  assert.throws(() => { confirmada.pagadorId = 'p4'; }, TypeError);
});

test('rejeita IDs, referências, descrição e seleções inválidas', () => {
  const grupo = criarContexto();
  for (const alteracoes of [
    { id: '' }, { id: null }, { descricao: '' }, { descricao: null },
    { sessaoId: 'ausente' }, { pagadorId: 'ausente' },
    { consumidoresIds: ['ausente'] }, { consumidoresIds: [] },
    { consumidoresIds: ['p1', 'p1'] }, { consumidoresIds: null },
    { consumidoresIds: [''] }, { consumidoresIds: [42] },
  ]) assert.throws(() => registrarDespesa(grupo, dadosDespesa(alteracoes)));
  const atualizado = registrarDespesa(grupo, dadosDespesa());
  assert.throws(() => registrarDespesa(atualizado, dadosDespesa()), /duplicado/);
  assert.deepEqual(grupo.despesas, []);
});

test('não permite despesa antes do início, após encerramento nem antes de outra operação', () => {
  const grupo = criarContexto();
  assert.throws(() => registrarDespesa(grupo, dadosDespesa({ ocorridaEm: '2032-06-15T17:00:00Z' })), /cronológica/);
  const futuro = registrarEntrada(grupo, SESSAO_ID, 'p2', FIM);
  assert.throws(() => registrarDespesa(futuro, dadosDespesa()), /cronológica/);
  const atualizado = registrarDespesa(grupo, dadosDespesa());
  assert.throws(() => registrarEntrada(atualizado, SESSAO_ID, 'p1', INICIO), /cronológica/);
  assert.throws(() => registrarDespesa(encerrarSessao(grupo, SESSAO_ID, DEPOIS), dadosDespesa()), /encerrada/);
});

test('reutiliza as validações monetárias do motor e aceita zero', () => {
  const grupo = criarContexto();
  for (const valorCentavos of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '103', null]) {
    assert.throws(() => registrarDespesa(grupo, dadosDespesa({ valorCentavos })), RangeError);
  }
  const atualizado = registrarDespesa(grupo, dadosDespesa({ valorCentavos: 0 }));
  assert.deepEqual(atualizado.despesas[0].parcelas, [
    { participanteId: 'p2', valorCentavos: 0 }, { participanteId: 'p3', valorCentavos: 0 },
  ]);
});

test('bloqueia soma de despesas que excede o limite de inteiros seguros', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesa({ valorCentavos: Number.MAX_SAFE_INTEGER }));
  assert.throws(() => registrarDespesa(grupo, dadosDespesa({ id: 'outra', valorCentavos: 1 })), /seguros/);
  assert.equal(grupo.despesas.length, 1);
});
