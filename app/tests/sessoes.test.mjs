import assert from 'node:assert/strict';
import test from 'node:test';

import {
  consultarPresentes, encerrarSessao, iniciarSessao, obterSessao, registrarEntrada, registrarSaida,
} from '../src/domain/sessoes.ts';
import { criarContexto, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';

const idsPresentes = (grupo, instante) => consultarPresentes(grupo, SESSAO_ID, instante).map((p) => p.id);

test('entradas, saídas e retorno preservam histórico e limites do intervalo', () => {
  const inicial = criarContexto();
  let grupo = registrarEntrada(inicial, SESSAO_ID, 'p2', INICIO);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p1', DEPOIS);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', DEPOIS);
  assert.deepEqual(idsPresentes(grupo, INICIO), ['p2']);
  assert.deepEqual(idsPresentes(grupo, '2032-06-15T18:59:59.999Z'), ['p2']);
  assert.deepEqual(idsPresentes(grupo, DEPOIS), ['p1']);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', DEPOIS);
  assert.deepEqual(idsPresentes(grupo, DEPOIS), ['p1', 'p2']);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p1', FIM);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', FIM);
  const encerrado = encerrarSessao(grupo, SESSAO_ID, FIM);
  assert.deepEqual(idsPresentes(encerrado, FIM), []);
  assert.deepEqual(idsPresentes(encerrado, INICIO), ['p2']);
  assert.equal(obterSessao(encerrado, SESSAO_ID).presencas.length, 3);
  assert.deepEqual(inicial.sessoes[0].presencas, []);
  assert.equal(grupo.sessoes[0].fimEm, null);
  assert.throws(() => { encerrado.sessoes[0].presencas[0].saidaEm = null; }, TypeError);
});

test('instantes equivalentes com fusos diferentes são normalizados antes da comparação', () => {
  let grupo = criarContexto();
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p1', '2032-06-15T15:00:00-03:00');
  assert.deepEqual(idsPresentes(grupo, '2032-06-15T20:00:00+02:00'), ['p1']);
  assert.equal(grupo.sessoes[0].presencas[0].entradaEm, '2032-06-15T18:00:00.000Z');
  grupo = registrarSaida(grupo, SESSAO_ID, 'p1', '2032-06-15T19:00:00.1Z');
  assert.equal(grupo.sessoes[0].presencas[0].saidaEm, '2032-06-15T19:00:00.100Z');
});

test('valida referências, duplicidades e estado de presença/sessão', () => {
  const grupo = criarContexto();
  const presente = registrarEntrada(grupo, SESSAO_ID, 'p1', INICIO);
  assert.throws(() => obterSessao(grupo, 'inexistente'), /não pertence/);
  assert.throws(() => registrarEntrada(grupo, 'inexistente', 'p1', INICIO), /não pertence/);
  assert.throws(() => registrarEntrada(grupo, SESSAO_ID, 'inexistente', INICIO), /não pertence/);
  assert.throws(() => registrarSaida(grupo, SESSAO_ID, 'inexistente', DEPOIS), /não pertence/);
  assert.throws(() => registrarEntrada(presente, SESSAO_ID, 'p1', DEPOIS), /já está/);
  assert.throws(() => registrarSaida(grupo, SESSAO_ID, 'p1', DEPOIS), /não está/);
  assert.throws(() => registrarSaida(presente, SESSAO_ID, 'p1', INICIO), /posterior/);
  assert.throws(() => iniciarSessao(grupo, { id: SESSAO_ID, nome: 'Outra', inicioEm: INICIO }), /duplicado/);
  const encerrado = encerrarSessao(grupo, SESSAO_ID, DEPOIS);
  assert.throws(() => registrarEntrada(encerrado, SESSAO_ID, 'p1', FIM), /encerrada/);
  assert.throws(() => registrarSaida(encerrado, SESSAO_ID, 'p1', FIM), /encerrada/);
  assert.throws(() => encerrarSessao(encerrado, SESSAO_ID, FIM), /encerrada/);
});

test('rejeita operações retroativas e consultas fora da sessão', () => {
  const grupo = criarContexto();
  const presente = registrarEntrada(grupo, SESSAO_ID, 'p1', DEPOIS);
  assert.throws(() => registrarEntrada(presente, SESSAO_ID, 'p2', INICIO), /cronológica/);
  assert.throws(() => registrarSaida(presente, SESSAO_ID, 'p1', INICIO), /cronológica/);
  assert.throws(() => encerrarSessao(grupo, SESSAO_ID, '2032-06-15T17:59:59Z'), /cronológica/);
  assert.throws(() => idsPresentes(grupo, '2032-06-15T17:59:59Z'), /fora/);
  const encerrado = encerrarSessao(grupo, SESSAO_ID, DEPOIS);
  assert.throws(() => idsPresentes(encerrado, FIM), /fora/);
});

for (const instante of [
  '19:00', '2032-06-15', '2032-06-15T19:00:00', '2032-02-30T19:00:00Z',
  '2031-02-29T19:00:00Z', '2032-13-01T19:00:00Z', '2032-06-15T24:00:00Z',
  '2032-06-15T19:00:00+24:00', '', null, 42, undefined,
]) {
  test(`rejeita instante inválido: ${instante}`, () => {
    const grupo = criarContexto();
    assert.throws(() => iniciarSessao(grupo, { id: 'nova', nome: 'Nova', inicioEm: instante }));
    assert.throws(() => registrarEntrada(grupo, SESSAO_ID, 'p1', instante));
    assert.throws(() => encerrarSessao(grupo, SESSAO_ID, instante));
    assert.throws(() => idsPresentes(grupo, instante));
  });
}

test('sessões têm históricos separados e IDs/nomes não vazios', () => {
  let grupo = criarContexto();
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p1', INICIO);
  grupo = iniciarSessao(grupo, { id: 'outra', nome: 'Outra', inicioEm: INICIO });
  assert.deepEqual(consultarPresentes(grupo, 'outra', DEPOIS), []);
  for (const valor of ['', null, ' ']) {
    assert.throws(() => iniciarSessao(grupo, { id: valor, nome: 'Nome', inicioEm: INICIO }));
    assert.throws(() => iniciarSessao(grupo, { id: 'nova', nome: valor, inicioEm: INICIO }));
  }
});

test('encerrar não exige saída: presenças abertas terminam no horário do encerramento', () => {
  let grupo = registrarEntrada(criarContexto(), SESSAO_ID, 'p1', INICIO);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', DEPOIS);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p3', FIM);
  const encerrado = encerrarSessao(grupo, SESSAO_ID, FIM);
  const sessao = obterSessao(encerrado, SESSAO_ID);
  assert.equal(sessao.fimEm, '2032-06-15T20:00:00.000Z');
  assert.deepEqual(sessao.presencas.map((p) => p.saidaEm), [sessao.fimEm, '2032-06-15T19:00:00.000Z', sessao.fimEm]);
  assert.deepEqual(idsPresentes(encerrado, FIM), []);
  assert.equal(grupo.sessoes[0].presencas[0].saidaEm, null);
});
