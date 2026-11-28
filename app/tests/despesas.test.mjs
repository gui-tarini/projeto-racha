import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa, sugerirConsumidores } from '../src/domain/despesas.ts';
import { ratearIgualmente } from '../src/domain/rateio-igualitario.ts';
import { encerrarSessao, registrarEntrada, registrarSaida } from '../src/domain/sessoes.ts';
import { criarContexto, dadosDespesa, dadosDespesaPercentual, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';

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

test('confirma modalidade igualitária explícita e mantém o contrato das chamadas antigas', () => {
  const grupo = criarContexto();
  const antiga = registrarDespesa(grupo, dadosDespesa()).despesas[0];
  const explicita = registrarDespesa(grupo, dadosDespesa({ rateio: { modalidade: 'igualitario' } })).despesas[0];
  assert.deepEqual(antiga.rateio, { modalidade: 'igualitario' });
  assert.deepEqual(explicita, antiga);
  assert.ok(Object.isFrozen(antiga.rateio));
});

test('registra percentuais 50/30/20 sem exigir consumo ou presença do pagador', () => {
  const dados = dadosDespesaPercentual({ valorCentavos: 10000 });
  dados.rateio.participantes.forEach((item, indice) => {
    item.percentualPontosBase = [5000, 3000, 2000][indice];
  });
  const grupo = registrarDespesa(criarContexto(), dados);
  assert.equal(grupo.despesas[0].rateio.modalidade, 'percentual');
  assert.equal(grupo.despesas[0].pagadorId, 'p1');
  assert.deepEqual(grupo.despesas[0].parcelas.map((item) => item.valorCentavos), [5000, 3000, 2000]);
  assert.deepEqual(grupo.sessoes[0].presencas, []);
});

test('registra os maiores restos percentuais, incluindo empates e mais pessoas que centavos', () => {
  for (const [total, esperado] of [[100, [33, 33, 34]], [2, [1, 0, 1]], [0, [0, 0, 0]]]) {
    const grupo = registrarDespesa(criarContexto(), dadosDespesaPercentual({ valorCentavos: total }));
    assert.deepEqual(grupo.despesas[0].parcelas.map((item) => item.valorCentavos), esperado);
    assert.deepEqual(grupo.despesas[0].consumidoresIds, ['p2', 'p3', 'p4']);
  }
});

test('copia pesos e listas e congela toda a configuração percentual confirmada', () => {
  const dados = dadosDespesaPercentual();
  const antes = structuredClone(dados);
  const grupo = registrarDespesa(criarContexto(), dados);
  const confirmada = grupo.despesas[0];
  assert.deepEqual(dados, antes);
  assert.equal(Object.isFrozen(dados.rateio.participantes[0]), false);
  dados.rateio.participantes[0].percentualPontosBase = 9999;
  dados.rateio.participantes.reverse();
  dados.consumidoresIds.reverse();
  assert.deepEqual(confirmada.rateio, antes.rateio);
  assert.deepEqual(confirmada.consumidoresIds, antes.consumidoresIds);
  assert.throws(() => { confirmada.rateio.modalidade = 'igualitario'; }, TypeError);
  assert.throws(() => confirmada.rateio.participantes.reverse(), TypeError);
  assert.throws(() => { confirmada.rateio.participantes[0].percentualPontosBase = 0; }, TypeError);
});

test('rejeita configurações explícitas inválidas sem assumir rateio igualitário', () => {
  for (const rateio of [null, 'percentual', [], {}, { modalidade: 'outra' },
    { modalidade: 'igualitario', participantes: [] },
    { modalidade: 'percentual' }, { modalidade: 'percentual', participantes: null },
    { modalidade: 'percentual', participantes: [] },
    { modalidade: 'percentual', participantes: [null] },
    { modalidade: 'percentual', participantes: [{ participanteId: 'p2', percentualPontosBase: '10000' }] },
  ]) {
    const grupo = criarContexto();
    assert.throws(() => registrarDespesa(grupo, dadosDespesa({ rateio })));
    assert.deepEqual(grupo.despesas, []);
  }
});

test('exige os mesmos consumidores e pesos na mesma ordem, sem completar ou reordenar listas', () => {
  for (const consumidoresIds of [[], null, ['p2', 'p3'], ['p2', 'p3', 'p4', 'p1'],
    ['p3', 'p2', 'p4'], ['p2', 'p2', 'p4'], ['p2', 'p3', 'fora']]) {
    assert.throws(() => registrarDespesa(criarContexto(), dadosDespesaPercentual({ consumidoresIds })), /consumidores/);
  }
});

test('valida pesos, soma e cadastro de todos os consumidores, inclusive com 0%', () => {
  for (const pesos of [[-1, 5001, 5000], [0.5, 4999.5, 5000], [3333, 3333, 3333], [10001, 0, 0]]) {
    const dados = dadosDespesaPercentual();
    dados.rateio.participantes.forEach((item, indice) => { item.percentualPontosBase = pesos[indice]; });
    assert.throws(() => registrarDespesa(criarContexto(), dados), RangeError);
  }
  const dados = dadosDespesaPercentual();
  dados.rateio.participantes[0].participanteId = 'fora';
  dados.consumidoresIds[0] = 'fora';
  dados.rateio.participantes.forEach((item, indice) => { item.percentualPontosBase = [0, 5000, 5000][indice]; });
  assert.throws(() => registrarDespesa(criarContexto(), dados), /pertence/);
  dados.rateio.participantes[0].participanteId = 'p2';
  dados.consumidoresIds[0] = 'p2';
  assert.deepEqual(registrarDespesa(criarContexto(), dados).despesas[0].parcelas.map((p) => p.valorCentavos), [0, 50, 50]);
});

test('rateio percentual preserva o limite seguro e não permite overflow acumulado', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesaPercentual({ valorCentavos: Number.MAX_SAFE_INTEGER }));
  const soma = grupo.despesas[0].parcelas.reduce((total, item) => total + BigInt(item.valorCentavos), 0n);
  assert.equal(soma, BigInt(Number.MAX_SAFE_INTEGER));
  assert.throws(() => registrarDespesa(grupo, dadosDespesa({ id: 'outra', valorCentavos: 1 })), /seguros/);
  for (const valorCentavos of [-1, NaN, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => registrarDespesa(criarContexto(), dadosDespesaPercentual({ valorCentavos })), RangeError);
  }
});
