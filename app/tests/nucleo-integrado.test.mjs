import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa, sugerirConsumidores } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { cadastrarParticipante, criarGrupo, renomearParticipante } from '../src/domain/grupos.ts';
import { consultarPresentes, encerrarSessao, iniciarSessao, registrarEntrada, registrarSaida } from '../src/domain/sessoes.ts';
import { BAR } from './fixtures/bar.mjs';
import { criarContexto, dadosDespesa, dadosDespesaPercentual, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';

test('fluxo integrado do bar: cadastro, chegadas, despesas, consumo, saldos, acertos e encerramento', () => {
  let grupo = criarGrupo(BAR.grupo);
  for (const participante of BAR.participantes) grupo = cadastrarParticipante(grupo, participante);
  grupo = iniciarSessao(grupo, BAR.sessao);
  for (const id of ['ana', 'bruno']) grupo = registrarEntrada(grupo, BAR.sessao.id, id, BAR.sessao.inicioEm);
  assert.deepEqual(sugerirConsumidores(grupo, BAR.sessao.id, BAR.despesas[0].ocorridaEm), ['ana', 'bruno']);
  grupo = registrarDespesa(grupo, BAR.despesas[0]);
  const primeiraConfirmada = grupo.despesas[0];
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((item) => item.consumoCentavos), [5000, 5000, 0, 0]);

  for (const id of ['carla', 'diego']) grupo = registrarEntrada(grupo, BAR.sessao.id, id, BAR.chegadaPosterior);
  assert.deepEqual(sugerirConsumidores(grupo, BAR.sessao.id, BAR.despesas[1].ocorridaEm), ['ana', 'bruno', 'carla', 'diego']);
  grupo = registrarDespesa(grupo, BAR.despesas[1]);
  const esperado = [
    { participanteId: 'ana', pagoCentavos: 10000, consumoCentavos: 7500, saldoCentavos: 2500 },
    { participanteId: 'bruno', pagoCentavos: 10000, consumoCentavos: 7500, saldoCentavos: 2500 },
    { participanteId: 'carla', pagoCentavos: 0, consumoCentavos: 2500, saldoCentavos: -2500 },
    { participanteId: 'diego', pagoCentavos: 0, consumoCentavos: 2500, saldoCentavos: -2500 },
  ];
  assert.deepEqual(calcularResumoFinanceiro(grupo), esperado);
  assert.deepEqual(sugerirAcertos(grupo), [
    { grupoId: BAR.grupo.id, deParticipanteId: 'carla', paraParticipanteId: 'ana', valorCentavos: 2500 },
    { grupoId: BAR.grupo.id, deParticipanteId: 'diego', paraParticipanteId: 'bruno', valorCentavos: 2500 },
  ]);
  for (const { id } of BAR.participantes) grupo = registrarSaida(grupo, BAR.sessao.id, id, BAR.saida);
  grupo = encerrarSessao(grupo, BAR.sessao.id, BAR.encerramento);
  grupo = renomearParticipante(grupo, 'ana', 'Ana de teste');
  assert.deepEqual(consultarPresentes(grupo, BAR.sessao.id, BAR.encerramento), []);
  assert.deepEqual(calcularResumoFinanceiro(grupo), esperado);
  assert.strictEqual(grupo.despesas[0], primeiraConfirmada);
  assert.equal(grupo.sessoes[0].presencas.length, 4);
});

test('mesmos módulos funcionam com outro grupo, valores, quantidade e seleção manual', () => {
  let grupo = criarContexto(5, 'outro-evento');
  for (const participante of grupo.participantes) grupo = registrarEntrada(grupo, SESSAO_ID, participante.id, INICIO);
  assert.equal(sugerirConsumidores(grupo, SESSAO_ID, DEPOIS).length, 5);
  grupo = registrarDespesa(grupo, dadosDespesa({
    valorCentavos: 31, pagadorId: 'p5', consumidoresIds: ['p3', 'p2', 'p1'],
  }));
  grupo = registrarSaida(grupo, SESSAO_ID, 'p1', FIM);
  assert.deepEqual(grupo.despesas[0].parcelas, [
    { participanteId: 'p3', valorCentavos: 11 },
    { participanteId: 'p2', valorCentavos: 10 },
    { participanteId: 'p1', valorCentavos: 10 },
  ]);
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((item) => item.saldoCentavos), [-10, -10, -11, 0, 31]);
  assert.equal(sugerirAcertos(grupo).reduce((soma, item) => soma + item.valorCentavos, 0), 31);
});

test('sessão combina modalidades e preserva parcelas e pesos após renomear e encerrar', () => {
  let grupo = criarContexto();
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
  grupo = registrarDespesa(grupo, dadosDespesa());
  const primeira = grupo.despesas[0];
  grupo = registrarDespesa(grupo, dadosDespesaPercentual({ id: 'percentual', pagadorId: 'p4' }));
  const segunda = grupo.despesas[1];
  const antes = calcularResumoFinanceiro(grupo);
  const acertos = sugerirAcertos(grupo);
  grupo = renomearParticipante(grupo, 'p4', 'Novo nome');
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', FIM);
  grupo = encerrarSessao(grupo, SESSAO_ID, FIM);
  assert.strictEqual(grupo.despesas[0], primeira);
  assert.strictEqual(grupo.despesas[1], segunda);
  assert.deepEqual(grupo.despesas.map((d) => d.rateio.modalidade), ['igualitario', 'percentual']);
  assert.deepEqual(calcularResumoFinanceiro(grupo), antes);
  assert.deepEqual(sugerirAcertos(grupo), acertos);
  assert.deepEqual(antes.map((item) => item.saldoCentavos), [103, -85, -84, 66]);
});
