import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

function conferirLiquidacao(grupo) {
  const resumo = calcularResumoFinanceiro(grupo);
  const saldos = new Map(resumo.map((item) => [item.participanteId, item.saldoCentavos]));
  const sugestoes = sugerirAcertos(grupo);
  for (const sugestao of sugestoes) {
    assert.equal(sugestao.grupoId, grupo.id);
    assert.ok(Number.isSafeInteger(sugestao.valorCentavos) && sugestao.valorCentavos > 0);
    assert.ok(saldos.get(sugestao.deParticipanteId) < 0);
    assert.ok(saldos.get(sugestao.paraParticipanteId) > 0);
    saldos.set(sugestao.deParticipanteId, saldos.get(sugestao.deParticipanteId) + sugestao.valorCentavos);
    saldos.set(sugestao.paraParticipanteId, saldos.get(sugestao.paraParticipanteId) - sugestao.valorCentavos);
  }
  assert.ok([...saldos.values()].every((valor) => valor === 0));
  assert.equal(resumo.reduce((total, item) => total + item.saldoCentavos, 0), 0);
  assert.deepEqual(sugerirAcertos(grupo), sugestoes);
  assert.deepEqual(calcularResumoFinanceiro(grupo), resumo);
}

test('resume consumo, pago e saldo de todos os membros, inclusive sem despesas', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesa());
  assert.deepEqual(calcularResumoFinanceiro(grupo), [
    { participanteId: 'p1', pagoCentavos: 103, consumoCentavos: 0, saldoCentavos: 103 },
    { participanteId: 'p2', pagoCentavos: 0, consumoCentavos: 52, saldoCentavos: -52 },
    { participanteId: 'p3', pagoCentavos: 0, consumoCentavos: 51, saldoCentavos: -51 },
    { participanteId: 'p4', pagoCentavos: 0, consumoCentavos: 0, saldoCentavos: 0 },
  ]);
  assert.deepEqual(sugerirAcertos(grupo), [
    { grupoId: grupo.id, deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 52 },
    { grupoId: grupo.id, deParticipanteId: 'p3', paraParticipanteId: 'p1', valorCentavos: 51 },
  ]);
  conferirLiquidacao(grupo);
});

test('sem despesas ou com saldo já zerado não sugere transferências', () => {
  assert.deepEqual(calcularResumoFinanceiro(criarContexto(0)), []);
  assert.deepEqual(sugerirAcertos(criarContexto()), []);
  const grupo = registrarDespesa(criarContexto(1), dadosDespesa({ consumidoresIds: ['p1'] }));
  assert.deepEqual(sugerirAcertos(grupo), []);
  assert.deepEqual(calcularResumoFinanceiro(grupo), [
    { participanteId: 'p1', pagoCentavos: 103, consumoCentavos: 103, saldoCentavos: 0 },
  ]);
});

test('vários credores e devedores são liquidados sem modificar o histórico', () => {
  let grupo = registrarDespesa(criarContexto(5), dadosDespesa({
    valorCentavos: 31, pagadorId: 'p5', consumidoresIds: ['p1', 'p2', 'p3'],
  }));
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'segunda', valorCentavos: 7, pagadorId: 'p1', consumidoresIds: ['p2', 'p4'],
  }));
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((item) => item.consumoCentavos), [11, 14, 10, 3, 0]);
  const antes = JSON.stringify(grupo);
  conferirLiquidacao(grupo);
  assert.equal(JSON.stringify(grupo), antes);
  assert.throws(() => { calcularResumoFinanceiro(grupo)[0].saldoCentavos = 0; }, TypeError);
  assert.throws(() => { sugerirAcertos(grupo)[0].valorCentavos = 0; }, TypeError);
});

test('acerto pode dividir a dívida entre credores, na ordem de cadastro', () => {
  let grupo = registrarDespesa(criarContexto(), dadosDespesa({
    valorCentavos: 17, pagadorId: 'p1', consumidoresIds: ['p4'],
  }));
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'segunda', valorCentavos: 23, pagadorId: 'p2', consumidoresIds: ['p4'],
  }));
  assert.deepEqual(sugerirAcertos(grupo).map((item) => [item.deParticipanteId, item.paraParticipanteId, item.valorCentavos]), [
    ['p4', 'p1', 17], ['p4', 'p2', 23],
  ]);
  conferirLiquidacao(grupo);
});

test('conserva valores e liquida combinações de totais, participantes e pagadores', () => {
  for (let quantidade = 1; quantidade <= 6; quantidade++) {
    for (let valor = 0; valor <= 71; valor++) {
      let grupo = criarContexto(quantidade);
      const ids = grupo.participantes.map((item) => item.id);
      grupo = registrarDespesa(grupo, dadosDespesa({ valorCentavos: valor, consumidoresIds: ids }));
      grupo = registrarDespesa(grupo, dadosDespesa({
        id: 'outra', valorCentavos: valor + 1, pagadorId: ids[ids.length - 1], consumidoresIds: ids.slice().reverse(),
      }));
      const resumo = calcularResumoFinanceiro(grupo);
      assert.equal(resumo.reduce((total, item) => total + item.pagoCentavos, 0), valor * 2 + 1);
      assert.equal(resumo.reduce((total, item) => total + item.consumoCentavos, 0), valor * 2 + 1);
      conferirLiquidacao(grupo);
    }
  }
});

test('conserva centavos e liquida saldos no limite dos inteiros seguros', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesa({
    valorCentavos: Number.MAX_SAFE_INTEGER, consumidoresIds: ['p2', 'p3', 'p4'],
  }));
  const resumo = calcularResumoFinanceiro(grupo);
  assert.equal(resumo.reduce((total, item) => total + BigInt(item.pagoCentavos), 0n), BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal(resumo.reduce((total, item) => total + BigInt(item.consumoCentavos), 0n), BigInt(Number.MAX_SAFE_INTEGER));
  conferirLiquidacao(grupo);
});

test('não mistura grupos e rejeita referências ou parcelas financeiras inconsistentes', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesa());
  const despesa = grupo.despesas[0];
  const outro = criarContexto(4, 'outro-grupo');
  assert.throws(() => calcularResumoFinanceiro({ ...outro, despesas: [despesa] }), /grupos/);
  for (const alteracoes of [
    { sessaoId: 'inexistente' }, { pagadorId: 'inexistente' },
    { consumidoresIds: ['inexistente'] }, { parcelas: [] },
    { parcelas: [{ participanteId: 'p2', valorCentavos: 51 }, { participanteId: 'p3', valorCentavos: 51 }] },
    { parcelas: [{ participanteId: 'p3', valorCentavos: 52 }, { participanteId: 'p2', valorCentavos: 51 }] },
    { valorCentavos: 1.5 },
  ]) {
    const inconsistente = { ...grupo, despesas: [{ ...despesa, ...alteracoes }] };
    assert.throws(() => calcularResumoFinanceiro(inconsistente));
    assert.throws(() => sugerirAcertos(inconsistente));
  }
  assert.throws(() => calcularResumoFinanceiro({ ...grupo, despesas: [despesa, despesa] }), /duplicado/);
  assert.throws(() => calcularResumoFinanceiro({ ...grupo, participantes: [...grupo.participantes, grupo.participantes[0]] }), /duplicado/);
});

test('rejeita também overflow de dados financeiros recebidos externamente', () => {
  const grupo = registrarDespesa(criarContexto(), dadosDespesa({ valorCentavos: Number.MAX_SAFE_INTEGER }));
  const despesa = grupo.despesas[0];
  const inconsistente = { ...grupo, despesas: [despesa, { ...despesa, id: 'outra' }] };
  assert.throws(() => calcularResumoFinanceiro(inconsistente), /seguros/);
});
