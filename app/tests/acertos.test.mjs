import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calcularSaldosPendentes, consultarOperacoesAcerto, criarHistoricoAcertos,
  LIMITE_PERDAO_CENTAVOS, registrarEventoAcerto, sugerirAcertosPendentes,
} from '../src/domain/acertos.ts';
import { sugerirPagamentosFlexiveis } from '../src/domain/acerto-flexivel.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

const T1 = '2032-06-15T19:10:00Z';
const T2 = '2032-06-15T19:20:00Z';
const T3 = '2032-06-15T20:00:00Z';

function divida(valorCentavos = 3333, quantidade = 2) {
  return registrarDespesa(criarContexto(quantidade), dadosDespesa({ valorCentavos, consumidoresIds: ['p2'] }));
}

function declaracao(valorCentavos, alteracoes = {}) {
  return {
    id: 'e1', operacaoId: 'p1', tipo: 'pagamento_declarado', autorId: 'p2', ocorridoEm: T1,
    deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos, ...alteracoes,
  };
}

function decisao(tipo = 'pagamento_confirmado', alteracoes = {}) {
  return { id: 'e2', operacaoId: 'p1', tipo, autorId: 'p1', ocorridoEm: T2, ...alteracoes };
}

function adicionar(grupo, historico, evento) {
  return registrarEventoAcerto(grupo, historico, evento, historico.versao);
}

function confirmado(grupo, valor) {
  let h = criarHistoricoAcertos(grupo.id);
  h = adicionar(grupo, h, declaracao(valor));
  return adicionar(grupo, h, decisao());
}

function saldos(grupo, historico) {
  return calcularSaldosPendentes(grupo, historico).map((p) => p.saldoPendenteCentavos);
}

test('dívida de 3333: declaração de 2000 não baixa saldo; confirmação deixa 1333', () => {
  const grupo = divida();
  const original = JSON.stringify(grupo);
  const vazio = criarHistoricoAcertos(grupo.id);
  const declarado = adicionar(grupo, vazio, declaracao(2000));
  assert.deepEqual(saldos(grupo, declarado), [3333, -3333]);
  assert.equal(consultarOperacoesAcerto(grupo, declarado)[0].estado, 'declarado');
  const recebido = adicionar(grupo, declarado, decisao());
  assert.deepEqual(saldos(grupo, recebido), [1333, -1333]);
  assert.equal(consultarOperacoesAcerto(grupo, recebido)[0].estado, 'confirmado');
  assert.equal(recebido.versao, 2);
  assert.deepEqual(recebido.eventos.map((e) => e.tipo), ['pagamento_declarado', 'pagamento_confirmado']);
  assert.deepEqual(sugerirAcertosPendentes(grupo, recebido), [{
    grupoId: grupo.id, deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 1333,
  }]);
  assert.equal(JSON.stringify(grupo), original);
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((p) => p.saldoCentavos), [3333, -3333]);
  assert.equal(vazio.eventos.length, 0);
  assert.equal(declarado.eventos.length, 1);
});

test('pagamento integral zera o pendente sem modificar despesas ou permitir outra quitação', () => {
  const grupo = divida();
  const h = confirmado(grupo, 3333);
  assert.deepEqual(saldos(grupo, h), [0, 0]);
  assert.deepEqual(sugerirAcertosPendentes(grupo, h), []);
  assert.throws(() => adicionar(grupo, h, declaracao(1, { id: 'e3', operacaoId: 'outro', ocorridoEm: T3 })), /transferível/);
  assert.equal(grupo.despesas[0].valorCentavos, 3333);
});

test('3333 menos 3300 confirmados e 33 aceitos pelo credor deixa zero; proposta sozinha não quita', () => {
  const grupo = divida();
  let h = confirmado(grupo, 3300);
  assert.deepEqual(saldos(grupo, h), [33, -33]);
  h = adicionar(grupo, h, declaracao(33, {
    id: 'e3', operacaoId: 'ajuste', tipo: 'ajuste_proposto', motivo: 'Diferença combinada', ocorridoEm: T3,
  }));
  assert.deepEqual(saldos(grupo, h), [33, -33]);
  assert.equal(consultarOperacoesAcerto(grupo, h)[1].estado, 'proposto');
  h = adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e4', operacaoId: 'ajuste', ocorridoEm: T3 }));
  assert.deepEqual(calcularSaldosPendentes(grupo, h), [
    { participanteId: 'p1', saldoDespesasCentavos: 3333, pagamentosEnviadosCentavos: 0,
      pagamentosRecebidosCentavos: 3300, perdaoRecebidoCentavos: 0, perdaoConcedidoCentavos: 33, saldoPendenteCentavos: 0 },
    { participanteId: 'p2', saldoDespesasCentavos: -3333, pagamentosEnviadosCentavos: 3300,
      pagamentosRecebidosCentavos: 0, perdaoRecebidoCentavos: 33, perdaoConcedidoCentavos: 0, saldoPendenteCentavos: 0 },
  ]);
  assert.equal(consultarOperacoesAcerto(grupo, h)[1].estado, 'aceito');
  assert.equal(grupo.despesas[0].parcelas[0].valorCentavos, 3333);
});

test('admite vários pagamentos parciais legítimos, inclusive dois do mesmo valor', () => {
  const grupo = divida();
  let h = criarHistoricoAcertos(grupo.id);
  for (const [indice, valor] of [1000, 1000, 1333].entries()) {
    h = adicionar(grupo, h, declaracao(valor, { id: `d${indice}`, operacaoId: `p${indice}`, ocorridoEm: T3 }));
    h = adicionar(grupo, h, decisao('pagamento_confirmado', { id: `c${indice}`, operacaoId: `p${indice}`, ocorridoEm: T3 }));
  }
  assert.deepEqual(saldos(grupo, h), [0, 0]);
  assert.deepEqual(consultarOperacoesAcerto(grupo, h).map((p) => p.valorCentavos), [1000, 1000, 1333]);
});

test('recusa e cancelamento preservam histórico e não afetam saldos', () => {
  const grupo = divida();
  for (const [tipo, autorId, estado] of [
    ['pagamento_recusado', 'p1', 'recusado'], ['pagamento_cancelado', 'p2', 'cancelado'],
  ]) {
    let h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(2000));
    h = adicionar(grupo, h, decisao(tipo, { autorId }));
    assert.equal(consultarOperacoesAcerto(grupo, h)[0].estado, estado);
    assert.deepEqual(saldos(grupo, h), [3333, -3333]);
    assert.equal(h.eventos.length, 2);
    assert.throws(() => adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e3' })), /decisão final/);
  }
});

test('recusar ajuste mantém a diferença pendente e impede aceite posterior da mesma operação', () => {
  const grupo = divida(33);
  let h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Centavos' }));
  h = adicionar(grupo, h, decisao('ajuste_recusado'));
  assert.deepEqual(saldos(grupo, h), [33, -33]);
  assert.equal(consultarOperacoesAcerto(grupo, h)[0].estado, 'recusado');
  assert.throws(() => adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e3' })), /decisão final/);
});

test('somente devedor declara, recebedor confirma/recusa e devedor cancela', () => {
  const grupo = divida(3333, 3);
  const vazio = criarHistoricoAcertos(grupo.id);
  for (const autorId of ['p1', 'p3', 'fora']) {
    assert.throws(() => adicionar(grupo, vazio, declaracao(100, { autorId })));
  }
  const h = adicionar(grupo, vazio, declaracao(100));
  for (const tipo of ['pagamento_confirmado', 'pagamento_recusado']) {
    for (const autorId of ['p2', 'p3']) assert.throws(() => adicionar(grupo, h, decisao(tipo, { autorId })), /autorizado/);
  }
  assert.throws(() => adicionar(grupo, h, decisao('pagamento_cancelado')), /autorizado/);
});

test('somente credor pode aceitar ou recusar perdão; não há aceite implícito', () => {
  const grupo = divida(33, 3);
  const h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Centavos' }));
  for (const tipo of ['ajuste_aceito', 'ajuste_recusado']) {
    for (const autorId of ['p2', 'p3']) assert.throws(() => adicionar(grupo, h, decisao(tipo, { autorId })), /credor/);
  }
  assert.deepEqual(saldos(grupo, h), [33, -33, 0]);
});

test('rejeita pagamento acima do devido, sem crédito por excedente da sugestão leve', () => {
  const grupo = divida(99);
  const h = criarHistoricoAcertos(grupo.id);
  const [leve] = sugerirPagamentosFlexiveis(sugerirAcertosPendentes(grupo, h), 'leve');
  assert.equal(leve.valorRecomendadoCentavos, 100);
  assert.throws(() => adicionar(grupo, h, declaracao(100)), /transferível/);
  assert.deepEqual(saldos(grupo, confirmado(grupo, 99)), [0, 0]);
});

test('revalida declarações concorrentes na confirmação, sem reservar ou gastar saldo duas vezes', () => {
  const grupo = divida();
  let h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(2500));
  h = adicionar(grupo, h, declaracao(1000, { id: 'e2', operacaoId: 'outro' }));
  assert.deepEqual(saldos(grupo, h), [3333, -3333]);
  h = adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e3', operacaoId: 'outro' }));
  const antes = JSON.stringify(h);
  assert.throws(() => adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e4' })), /transferível/);
  assert.deepEqual(saldos(grupo, h), [2333, -2333]);
  assert.equal(JSON.stringify(h), antes);
});

test('ajuste desatualizado por outro pagamento precisa ser recusado e reproposto', () => {
  const grupo = divida(33);
  let h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Residual' }));
  h = adicionar(grupo, h, declaracao(1, { id: 'e2', operacaoId: 'pagamento' }));
  h = adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e3', operacaoId: 'pagamento' }));
  assert.throws(() => adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e4' })), /transferível/);
  h = adicionar(grupo, h, decisao('ajuste_recusado', { id: 'e4' }));
  h = adicionar(grupo, h, declaracao(32, { id: 'e5', operacaoId: 'novo-ajuste', tipo: 'ajuste_proposto', motivo: 'Residual atual', ocorridoEm: T3 }));
  h = adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e6', operacaoId: 'novo-ajuste', ocorridoEm: T3 }));
  assert.deepEqual(saldos(grupo, h), [0, 0]);
});

test('limita perdão ao residual completo de 1 a 99 centavos, sem fragmentar uma dívida grande', () => {
  assert.equal(LIMITE_PERDAO_CENTAVOS, 99);
  for (const [dividaInicial, ajuste] of [[100, 99], [3333, 33], [33, 32], [33, 34]]) {
    const grupo = divida(dividaInicial);
    assert.throws(() => adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(ajuste, {
      tipo: 'ajuste_proposto', motivo: 'Diferença',
    })), RangeError);
  }
  for (const valor of [1, 33, 99]) {
    const grupo = divida(valor);
    let h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(valor, { tipo: 'ajuste_proposto', motivo: 'Diferença' }));
    h = adicionar(grupo, h, decisao('ajuste_aceito'));
    assert.deepEqual(saldos(grupo, h), [0, 0]);
    assert.equal(calcularSaldosPendentes(grupo, h)[0].pagamentosRecebidosCentavos, 0);
  }
});

test('exige saldo devedor e credor reais; rejeita mesma pessoa, desconhecidos ou saldo zero', () => {
  const grupo = divida(3333, 3);
  for (const alteracoes of [
    { deParticipanteId: 'p1', paraParticipanteId: 'p2', autorId: 'p1' },
    { paraParticipanteId: 'p3' }, { deParticipanteId: 'p3', autorId: 'p3' },
    { paraParticipanteId: 'p2' }, { paraParticipanteId: 'fora' },
  ]) assert.throws(() => adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(1, alteracoes)));
  const vazio = criarContexto(2);
  assert.throws(() => adicionar(vazio, criarHistoricoAcertos(vazio.id), declaracao(1)), /transferível/);
});

test('ID duplicado e decisões repetidas nunca reaplicam confirmação nem perdão', () => {
  const grupo = divida(33);
  const inicial = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33));
  assert.throws(() => adicionar(grupo, inicial, declaracao(33)), /evento duplicado/);
  assert.throws(() => adicionar(grupo, inicial, declaracao(33, { id: 'e3' })), /operação duplicado/);
  assert.throws(() => adicionar(grupo, inicial, declaracao(33, { id: 'e3', tipo: 'ajuste_proposto', motivo: 'Outro tipo' })), /operação duplicado/);
  const recebido = adicionar(grupo, inicial, decisao());
  for (const tipo of ['pagamento_confirmado', 'pagamento_recusado', 'pagamento_cancelado']) {
    assert.throws(() => adicionar(grupo, recebido, decisao(tipo, { id: 'e3' })), /decisão final/);
  }
  let ajustado = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Residual' }));
  ajustado = adicionar(grupo, ajustado, decisao('ajuste_aceito'));
  assert.throws(() => adicionar(grupo, ajustado, decisao('ajuste_aceito', { id: 'e3' })), /decisão final/);
});

test('impede versões desatualizadas e eventos de operação inexistente ou de outro tipo', () => {
  const grupo = divida(33);
  const vazio = criarHistoricoAcertos(grupo.id);
  const h = adicionar(grupo, vazio, declaracao(33));
  for (const versao of [0, -1, NaN, undefined, '1', 2]) {
    assert.throws(() => registrarEventoAcerto(grupo, h, decisao(), versao), /desatualizada/);
  }
  assert.throws(() => adicionar(grupo, vazio, decisao()), /não encontrada/);
  assert.throws(() => adicionar(grupo, h, decisao('ajuste_aceito')), /incompatível/);
  const proposta = adicionar(grupo, vazio, declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Residual' }));
  assert.throws(() => adicionar(grupo, proposta, decisao()), /incompatível/);
});

test('não permite decisões substituírem valor, participantes ou motivo da declaração original', () => {
  const grupo = divida();
  const h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(2000));
  for (const extras of [{ valorCentavos: 1 }, { deParticipanteId: 'p1' }, { paraParticipanteId: 'p2' }, { motivo: 'Alterado' }]) {
    assert.throws(() => adicionar(grupo, h, decisao('pagamento_confirmado', extras)), /substituir/);
  }
});

test('novas despesas posteriores ao pagamento não reaplicam a baixa nem invalidam o histórico', () => {
  let grupo = divida();
  let h = confirmado(grupo, 2000);
  const anterior = JSON.stringify(h);
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'nova', valorCentavos: 500, consumidoresIds: ['p2'], ocorridaEm: '2032-06-15T19:30:00Z' }));
  assert.deepEqual(saldos(grupo, h), [1833, -1833]);
  assert.deepEqual(saldos(grupo, h), [1833, -1833]);
  assert.equal(JSON.stringify(h), anterior);
  h = adicionar(grupo, h, declaracao(1833, { id: 'e3', operacaoId: 'restante', ocorridoEm: T3 }));
  h = adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e4', operacaoId: 'restante', ocorridoEm: T3 }));
  assert.deepEqual(h.eventos.map((e) => e.despesasIds.length), [1, 1, 2, 2]);
  assert.deepEqual(saldos(grupo, h), [0, 0]);
});

test('uma nova despesa pode inverter devedor e credor sem apagar nem reaplicar pagamento antigo', () => {
  let grupo = divida();
  let h = confirmado(grupo, 2000);
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'inverte', valorCentavos: 4000, pagadorId: 'p2', consumidoresIds: ['p1'], ocorridaEm: '2032-06-15T19:30:00Z',
  }));
  assert.deepEqual(saldos(grupo, h), [-2667, 2667]);
  assert.deepEqual(sugerirAcertosPendentes(grupo, h), [{ grupoId: grupo.id, deParticipanteId: 'p1', paraParticipanteId: 'p2', valorCentavos: 2667 }]);
  h = adicionar(grupo, h, declaracao(2667, {
    id: 'e3', operacaoId: 'volta', deParticipanteId: 'p1', paraParticipanteId: 'p2', autorId: 'p1', ocorridoEm: T3,
  }));
  h = adicionar(grupo, h, decisao('pagamento_confirmado', { id: 'e4', operacaoId: 'volta', autorId: 'p2', ocorridoEm: T3 }));
  assert.deepEqual(saldos(grupo, h), [0, 0]);
  assert.equal(consultarOperacoesAcerto(grupo, h)[0].valorCentavos, 2000);
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((p) => p.saldoCentavos), [-667, 667]);
});

test('mudança de rotas com terceiro participante não desconta pagamento da nova sugestão novamente', () => {
  let grupo = divida(100, 3);
  const h = confirmado(grupo, 40);
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'terceiro', valorCentavos: 100, pagadorId: 'p3', consumidoresIds: ['p1'], ocorridaEm: '2032-06-15T19:30:00Z',
  }));
  assert.deepEqual(saldos(grupo, h), [-40, -60, 100]);
  assert.deepEqual(sugerirAcertosPendentes(grupo, h), [
    { grupoId: grupo.id, deParticipanteId: 'p1', paraParticipanteId: 'p3', valorCentavos: 40 },
    { grupoId: grupo.id, deParticipanteId: 'p2', paraParticipanteId: 'p3', valorCentavos: 60 },
  ]);
});

test('nova despesa invalida aceite de ajuste que deixou de ser o residual completo', () => {
  let grupo = divida(33);
  const h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(33, { tipo: 'ajuste_proposto', motivo: 'Residual' }));
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'nova', valorCentavos: 100, consumidoresIds: ['p2'], ocorridaEm: '2032-06-15T19:30:00Z' }));
  assert.deepEqual(saldos(grupo, h), [133, -133]);
  assert.throws(() => adicionar(grupo, h, decisao('ajuste_aceito', { ocorridoEm: T3 })), /residual completo/);
});

test('histórico vazio preserva sugestões existentes e as pendentes alimentam o Acerto Flexível', () => {
  for (const valor of [0, 1, 3333, Number.MAX_SAFE_INTEGER]) {
    const grupo = divida(valor);
    const h = criarHistoricoAcertos(grupo.id);
    assert.deepEqual(sugerirAcertosPendentes(grupo, h), sugerirAcertos(grupo));
  }
  const grupo = divida();
  const [leve] = sugerirPagamentosFlexiveis(sugerirAcertosPendentes(grupo, confirmado(grupo, 2000)), 'leve');
  assert.equal(leve.valorExatoCentavos, 1333);
  assert.equal(leve.valorRecomendadoCentavos, 1300);
  assert.equal(leve.diferencaPendenteCentavos, 33);
});

test('mantém exatidão no limite seguro em pagamento integral e pagamento com residual perdoado', () => {
  const grupo = divida(Number.MAX_SAFE_INTEGER);
  assert.deepEqual(saldos(grupo, confirmado(grupo, Number.MAX_SAFE_INTEGER)), [0, 0]);
  let h = confirmado(grupo, Number.MAX_SAFE_INTEGER - 99);
  assert.deepEqual(saldos(grupo, h), [99, -99]);
  h = adicionar(grupo, h, declaracao(99, { id: 'e3', operacaoId: 'residual', tipo: 'ajuste_proposto', motivo: 'Diferença', ocorridoEm: T3 }));
  h = adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e4', operacaoId: 'residual', ocorridoEm: T3 }));
  const credor = calcularSaldosPendentes(grupo, h)[0];
  assert.equal(credor.saldoPendenteCentavos, 0);
  assert.equal(BigInt(credor.pagamentosRecebidosCentavos) + BigInt(credor.perdaoConcedidoCentavos), BigInt(Number.MAX_SAFE_INTEGER));
});

test('conserva centavos em combinações de pagamentos parciais, integrais e ajustes', () => {
  for (let total = 1; total <= 175; total++) {
    const grupo = divida(total);
    const pago = Math.max(1, Math.trunc(total / 2));
    let h = confirmado(grupo, pago);
    const restante = total - pago;
    assert.deepEqual(saldos(grupo, h), [restante, restante === 0 ? 0 : -restante]);
    if (restante > 0) {
      h = adicionar(grupo, h, declaracao(restante, { id: 'e3', operacaoId: 'ajuste', tipo: 'ajuste_proposto', motivo: 'Residual', ocorridoEm: T3 }));
      h = adicionar(grupo, h, decisao('ajuste_aceito', { id: 'e4', operacaoId: 'ajuste', ocorridoEm: T3 }));
    }
    const resumo = calcularSaldosPendentes(grupo, h);
    assert.ok(resumo.every((p) => Number.isSafeInteger(p.saldoPendenteCentavos)));
    assert.equal(resumo.reduce((soma, p) => soma + BigInt(p.saldoPendenteCentavos), 0n), 0n);
    assert.equal(resumo[0].pagamentosRecebidosCentavos + resumo[0].perdaoConcedidoCentavos, total);
    assert.deepEqual(sugerirAcertosPendentes(grupo, h), []);
  }
});

test('entradas e saídas são independentes e imutáveis, inclusive histórico vindo de JSON', () => {
  const grupo = divida();
  const dados = declaracao(2000);
  const original = structuredClone(dados);
  const h = adicionar(grupo, criarHistoricoAcertos(grupo.id), dados);
  assert.deepEqual(dados, original);
  assert.equal(Object.isFrozen(dados), false);
  dados.valorCentavos = 1;
  const bruto = JSON.parse(JSON.stringify(h));
  const novo = adicionar(grupo, bruto, decisao());
  bruto.eventos[0].valorCentavos = 99999;
  assert.deepEqual(saldos(grupo, novo), [1333, -1333]);
  assert.throws(() => novo.eventos.push(novo.eventos[0]), TypeError);
  assert.throws(() => novo.eventos[0].despesasIds.push('outra'), TypeError);
  assert.throws(() => { novo.eventos[0].valorCentavos = 0; }, TypeError);
  const operacoes = consultarOperacoesAcerto(grupo, novo);
  assert.throws(() => { operacoes[0].estado = 'declarado'; }, TypeError);
  const resumo = calcularSaldosPendentes(grupo, novo);
  assert.throws(() => { resumo[0].saldoPendenteCentavos = 0; }, TypeError);
});

test('consultas e reconstrução são determinísticas e não alteram o histórico', () => {
  const grupo = divida();
  const h = JSON.parse(JSON.stringify(confirmado(grupo, 2000)));
  const antes = JSON.stringify(h);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(calcularSaldosPendentes(grupo, h), calcularSaldosPendentes(grupo, h));
    assert.deepEqual(consultarOperacoesAcerto(grupo, h), consultarOperacoesAcerto(grupo, h));
    assert.deepEqual(sugerirAcertosPendentes(grupo, h), sugerirAcertosPendentes(grupo, h));
  }
  assert.equal(JSON.stringify(h), antes);
});

test('rejeita valores inválidos, texto, falta de motivo e tipos desconhecidos', () => {
  const grupo = divida();
  const h = criarHistoricoAcertos(grupo.id);
  for (const valor of [0, -1, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, '1', true, null, undefined, 1n]) {
    for (const tipo of ['pagamento_declarado', 'ajuste_proposto']) {
      assert.throws(() => adicionar(grupo, h, declaracao(valor, { tipo, motivo: 'Residual' })), RangeError);
    }
  }
  for (const motivo of ['', '  ', null, undefined, 1]) {
    assert.throws(() => adicionar(grupo, h, declaracao(33, { tipo: 'ajuste_proposto', motivo })), TypeError);
  }
  for (const campo of ['id', 'operacaoId', 'autorId', 'deParticipanteId', 'paraParticipanteId']) {
    for (const valor of ['', '  ', 1, null]) assert.throws(() => adicionar(grupo, h, declaracao(100, { [campo]: valor })), TypeError);
  }
  for (const evento of [null, undefined, [], 1, {}, declaracao(1, { tipo: 'desconhecido' })]) {
    assert.throws(() => adicionar(grupo, h, evento));
  }
});

test('normaliza instantes e rejeita datas inválidas ou eventos retroativos', () => {
  const grupo = divida();
  const vazio = criarHistoricoAcertos(grupo.id);
  for (const ocorridoEm of ['', 'hora', '2032-02-30T19:00:00Z', '2032-06-15T18:59:59Z']) {
    assert.throws(() => adicionar(grupo, vazio, declaracao(100, { ocorridoEm })));
  }
  const h = adicionar(grupo, vazio, declaracao(100, { ocorridoEm: '2032-06-15T16:10:00-03:00' }));
  assert.equal(h.eventos[0].ocorridoEm, '2032-06-15T19:10:00.000Z');
  assert.throws(() => adicionar(grupo, h, decisao('pagamento_confirmado', { ocorridoEm: '2032-06-15T19:09:59Z' })), /anteceder/);
  assert.deepEqual(saldos(grupo, adicionar(grupo, h, decisao('pagamento_confirmado', { ocorridoEm: T1 }))), [3233, -3233]);
});

test('não mistura grupos e rejeita histórico, sequência, duplicatas e prefixos adulterados', () => {
  const grupo = divida();
  const h = confirmado(grupo, 2000);
  const outro = { ...grupo, id: 'outro' };
  assert.throws(() => calcularSaldosPendentes(outro, h), /grupos/);
  for (const adulterar of [
    (c) => { c.versao = 1; }, (c) => { c.eventos = null; },
    (c) => { c.eventos = new Array(2); },
    (c) => { c.eventos[1].id = 'e1'; }, (c) => { c.eventos[1].versao = 1; },
    (c) => { c.eventos[1].grupoId = 'outro'; },
    (c) => { c.eventos[1].autorId = 'p2'; },
    (c) => { c.eventos[0].valorCentavos = 99999; },
    (c) => { c.eventos[1].despesasIds = []; },
    (c) => { c.eventos[0].despesasIds = ['ausente']; },
    (c) => { c.eventos[0].despesasIds = new Array(1); },
    (c) => { c.eventos[1].tipo = 'ajuste_aceito'; },
  ]) {
    const copia = structuredClone(h);
    adulterar(copia);
    const antes = JSON.stringify(copia);
    assert.throws(() => calcularSaldosPendentes(grupo, copia));
    assert.throws(() => consultarOperacoesAcerto(grupo, copia));
    assert.equal(JSON.stringify(copia), antes);
  }
  for (const bruto of [null, [], {}, { grupoId: grupo.id, versao: 0, eventos: null }]) {
    assert.throws(() => calcularSaldosPendentes(grupo, bruto));
  }
  assert.throws(() => calcularSaldosPendentes({ ...grupo, despesas: [] }, h), /Prefixo/);
});

test('nova despesa que inverte o saldo impede confirmar uma declaração antiga sem saldo disponível', () => {
  let grupo = divida();
  const h = adicionar(grupo, criarHistoricoAcertos(grupo.id), declaracao(2000));
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'inverte', valorCentavos: 4000, pagadorId: 'p2', consumidoresIds: ['p1'], ocorridaEm: '2032-06-15T19:30:00Z',
  }));
  assert.deepEqual(saldos(grupo, h), [-667, 667]);
  assert.throws(() => adicionar(grupo, h, decisao('pagamento_confirmado', { ocorridoEm: T3 })), /transferível/);
  assert.equal(consultarOperacoesAcerto(grupo, h)[0].estado, 'declarado');
});

test('a reconstrução rejeita reordenação de despesas de um prefixo já considerado', () => {
  let grupo = divida();
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'outra', valorCentavos: 500, consumidoresIds: ['p2'], ocorridaEm: '2032-06-15T19:05:00Z' }));
  const h = confirmado(grupo, 2000);
  const reordenado = { ...grupo, despesas: [...grupo.despesas].reverse() };
  assert.throws(() => calcularSaldosPendentes(reordenado, h), /removido ou reordenado/);
  assert.deepEqual(saldos(grupo, h), [1833, -1833]);
});

test('vários devedores e credores preservam conservação após pagamentos parciais e integrais', () => {
  let grupo = registrarDespesa(criarContexto(4), dadosDespesa({
    valorCentavos: 101, consumidoresIds: ['p2', 'p3', 'p4'],
  }));
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'segunda', valorCentavos: 51, pagadorId: 'p4', consumidoresIds: ['p1', 'p2'] }));
  let h = criarHistoricoAcertos(grupo.id);
  assert.deepEqual(saldos(grupo, h), [75, -59, -34, 18]);
  assert.deepEqual(sugerirAcertosPendentes(grupo, h), sugerirAcertos(grupo));
  h = adicionar(grupo, h, declaracao(30));
  h = adicionar(grupo, h, decisao());
  assert.deepEqual(saldos(grupo, h), [45, -29, -34, 18]);
  for (let indice = 0; indice < 4; indice++) {
    const [sugestao] = sugerirAcertosPendentes(grupo, h);
    if (!sugestao) break;
    const operacaoId = `restante-${indice}`;
    h = adicionar(grupo, h, declaracao(sugestao.valorCentavos, {
      id: `d-${indice}`, operacaoId, deParticipanteId: sugestao.deParticipanteId,
      paraParticipanteId: sugestao.paraParticipanteId, autorId: sugestao.deParticipanteId, ocorridoEm: T3,
    }));
    h = adicionar(grupo, h, decisao('pagamento_confirmado', {
      id: `c-${indice}`, operacaoId, autorId: sugestao.paraParticipanteId, ocorridoEm: T3,
    }));
  }
  assert.deepEqual(saldos(grupo, h), [0, 0, 0, 0]);
  assert.equal(calcularSaldosPendentes(grupo, h).reduce((soma, p) => soma + p.pagamentosRecebidosCentavos, 0), 93);
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((p) => p.saldoCentavos), [75, -59, -34, 18]);
});

test('limita pagamento ao crédito do recebedor sem exigir a rota sugerida inicialmente', () => {
  let grupo = registrarDespesa(criarContexto(4), dadosDespesa({
    valorCentavos: 101, consumidoresIds: ['p2', 'p3', 'p4'],
  }));
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'segunda', valorCentavos: 51, pagadorId: 'p4', consumidoresIds: ['p1', 'p2'] }));
  let h = criarHistoricoAcertos(grupo.id);
  assert.throws(() => adicionar(grupo, h, declaracao(19, { paraParticipanteId: 'p4' })), /transferível/);
  h = adicionar(grupo, h, declaracao(18, { paraParticipanteId: 'p4' }));
  h = adicionar(grupo, h, decisao('pagamento_confirmado', { autorId: 'p4' }));
  assert.deepEqual(saldos(grupo, h), [75, -41, -34, 0]);
  assert.deepEqual(sugerirAcertosPendentes(grupo, h).map((p) => [p.deParticipanteId, p.paraParticipanteId, p.valorCentavos]), [
    ['p2', 'p1', 41], ['p3', 'p1', 34],
  ]);
});
