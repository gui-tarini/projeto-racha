import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularSaldosPendentes, criarHistoricoAcertos, registrarEventoAcerto, saldoTransferivelEntre } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { acoesDaOperacao, estadoFinanceiro, historicoFinanceiro, painelDeAcertos, planoDeAcertos, podeProporAjuste, saldoLiquidoPrevisto, valorDoPagamento, valorInicialPagamento } from '../src/features/acertos-apresentacao.ts';
import { historicoDaGalera, textoParaCompartilharAcertoFlexivel, textoParaCompartilharSessao } from '../src/features/comanda.ts';
import { situacaoDoGrupo } from '../src/features/painel.ts';
import { meuPainel, meusRegistros, situacaoParaMim } from '../src/features/quem-sou.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

function divida(valorCentavos = 3333, grupoId = 'teste') {
  return registrarDespesa(criarContexto(2, grupoId), dadosDespesa({ valorCentavos, consumidoresIds: ['p2'] }));
}
function evento(grupo, historico, dados) {
  return registrarEventoAcerto(grupo, historico, { ocorridoEm: '2032-06-15T20:00:00Z', ...dados }, historico.versao);
}
function declarado(grupo, valorCentavos = 2000) {
  return evento(grupo, criarHistoricoAcertos(grupo.id), { id: 'd', operacaoId: 'p', tipo: 'pagamento_declarado', autorId: 'p2',
    deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos });
}
function decidir(grupo, h, tipo, autorId = 'p1') {
  return evento(grupo, h, { id: 'decisao', operacaoId: 'p', tipo, autorId });
}

test('estados derivam de eventos efetivos e saldos, inclusive declarações remanescentes após quitação', () => {
  const grupo = divida();
  const vazio = criarHistoricoAcertos(grupo.id);
  const declaracao = declarado(grupo);
  assert.equal(painelDeAcertos(grupo, vazio).estado, 'Pendente');
  assert.equal(painelDeAcertos(grupo, declaracao).estado, 'Aguardando confirmação');
  assert.equal(painelDeAcertos(grupo, decidir(grupo, declaracao, 'pagamento_recusado')).estado, 'Pendente');
  assert.equal(painelDeAcertos(grupo, decidir(grupo, declaracao, 'pagamento_cancelado', 'p2')).estado, 'Pendente');
  const parcial = painelDeAcertos(grupo, decidir(grupo, declaracao, 'pagamento_confirmado'));
  assert.equal(parcial.estado, 'Parcialmente pago');
  assert.equal(parcial.conta.acertos[0].valorCentavos, 3333);
  assert.equal(parcial.saldos[0].saldoPendenteCentavos, 1333);
  const integral = decidir(grupo, declarado(grupo, 3333), 'pagamento_confirmado');
  assert.equal(painelDeAcertos(grupo, integral).estado, 'Quitado');
  assert.equal(estadoFinanceiro(parcial.saldos, parcial.operacoes, 'p2'), 'Parcialmente pago');
});

test('os indicadores de Início/Grupos, aba Acertos e resumo usam a mesma pendência', () => {
  const grupo = divida();
  const h = decidir(grupo, declarado(grupo), 'pagamento_confirmado');
  assert.deepEqual(situacaoDoGrupo(grupo, h), { tipo: 'pendente', valorCentavos: 1333 });
  assert.deepEqual(situacaoParaMim(grupo, { teste: 'p2' }, h), { tipo: 'pagar', valorCentavos: 1333 });
  assert.equal(meuPainel([grupo], { teste: 'p2' }, { teste: h }).voceDeveCentavos, 1333);
  assert.equal(planoDeAcertos(grupo, h, 'exato', 'atual').propostas[0].valorExatoCentavos, 1333);
  const texto = textoParaCompartilharAcertoFlexivel(grupo.nome, painelDeAcertos(grupo, h).conta,
    planoDeAcertos(grupo, h, 'leve', 'atual').propostas, 'leve');
  assert.match(texto, /Exato: R\$ 13,33; faltariam R\$ 0,33/);
});

test('limite transferível é compartilhado com o domínio e não permite registrar excedentes', () => {
  const grupo = divida(3350);
  const h = criarHistoricoAcertos(grupo.id);
  const saldos = calcularSaldosPendentes(grupo, h);
  const [t] = planoDeAcertos(grupo, h, 'leve', 'atual').propostas;
  assert.equal(valorInicialPagamento(t), '33,50');
  assert.equal(saldoTransferivelEntre(saldos, 'p2', 'p1'), 3350);
  assert.equal(valorDoPagamento(saldos, t, 'p2', '20,00'), 2000);
  for (const valor of ['34,00', '0', '-1', '1,001', 'NaN', '1e3', '999999999999999999']) {
    assert.throws(() => valorDoPagamento(saldos, t, 'p2', valor));
  }
  assert.throws(() => valorDoPagamento(saldos, t, 'p1', '20'), /devedor/);
  assert.throws(() => saldoTransferivelEntre(saldos, 'p2', 'p2'), /distintos/);
  assert.throws(() => saldoTransferivelEntre(saldos, 'sumiu', 'p1'), /não encontrado/);
  assert.equal(saldoTransferivelEntre(saldos, 'p1', 'p2'), 0);
});

test('permissões de decisão exigem a identidade local adequada e não reaparecem em estados finais', () => {
  const pagamento = { tipo: 'pagamento', estado: 'declarado', deParticipanteId: 'p2', paraParticipanteId: 'p1' };
  assert.deepEqual(acoesDaOperacao(pagamento), []);
  assert.deepEqual(acoesDaOperacao(pagamento, 'outro'), []);
  assert.deepEqual(acoesDaOperacao(pagamento, 'p2'), ['pagamento_cancelado']);
  assert.deepEqual(acoesDaOperacao(pagamento, 'p1'), ['pagamento_confirmado', 'pagamento_recusado']);
  assert.deepEqual(acoesDaOperacao({ ...pagamento, estado: 'confirmado' }, 'p1'), []);
  const ajuste = { ...pagamento, tipo: 'ajuste', estado: 'proposto' };
  assert.deepEqual(acoesDaOperacao(ajuste, 'p1'), ['ajuste_aceito', 'ajuste_recusado']);
  assert.deepEqual(acoesDaOperacao(ajuste, 'p2'), []);
});

test('ajuste só é oferecido para residual elegível e somente o aceite produz Quitado com ajuste', () => {
  const grupo = divida();
  let h = decidir(grupo, declarado(grupo, 3300), 'pagamento_confirmado');
  const [t] = planoDeAcertos(grupo, h, 'leve', 'atual').propostas;
  let painel = painelDeAcertos(grupo, h);
  assert.equal(t.valorRecomendadoCentavos, 33);
  assert.equal(podeProporAjuste(painel.saldos, painel.operacoes, t, 'p2'), true);
  assert.equal(podeProporAjuste(painel.saldos, painel.operacoes, t, 'p1'), false);
  h = evento(grupo, h, { id: 'proposta', operacaoId: 'ajuste', tipo: 'ajuste_proposto', autorId: 'p2',
    deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 33, motivo: 'Diferença' });
  painel = painelDeAcertos(grupo, h);
  assert.equal(podeProporAjuste(painel.saldos, painel.operacoes, t, 'p2'), false);
  assert.equal(painel.estado, 'Parcialmente pago');
  const aceito = evento(grupo, h, { id: 'aceite', operacaoId: 'ajuste', tipo: 'ajuste_aceito', autorId: 'p1' });
  assert.equal(painelDeAcertos(grupo, aceito).estado, 'Quitado com ajuste');
  assert.deepEqual(planoDeAcertos(grupo, aceito, 'leve', 'auto').propostas, []);
  const historico = historicoFinanceiro(grupo, aceito);
  assert.match(historico[0].rotulo, /não é dinheiro recebido/);
  assert.equal(historico[0].autor, 'Pessoa 1');
  assert.equal(historico[0].valorCentavos, 33);
});

test('histórico pessoal continua acessível depois de quitar e não inclui operações de outros grupos sem identidade', () => {
  const grupo = divida();
  const outro = divida(1000, 'outro');
  const h = decidir(grupo, declarado(grupo, 3333), 'pagamento_confirmado');
  const mapas = { teste: h, outro: declarado(outro, 500) };
  assert.deepEqual(meuPainel([grupo, outro], { teste: 'p2' }, mapas).acertos, []);
  assert.deepEqual(meusRegistros([grupo, outro], { teste: 'p2' }, mapas).map((r) => [r.grupo.id, r.total, r.aguardando]), [['teste', 1, 0]]);
  assert.deepEqual(meusRegistros([grupo, outro], {}, mapas), []);
  assert.throws(() => historicoDaGalera(grupo, {}), /não carregado/);
  assert.throws(() => historicoDaGalera(grupo, { teste: mapas.outro }), /não carregado/);
});

test('grupos diferentes continuam sem compensação automática após confirmações', () => {
  const um = divida(3333, 'um');
  const dois = divida(5000, 'dois');
  const historicos = { um: decidir(um, declarado(um), 'pagamento_confirmado'), dois: criarHistoricoAcertos('dois') };
  const painel = meuPainel([um, dois], { um: 'p1', dois: 'p2' }, historicos);
  assert.equal(painel.teDevemCentavos, 1333);
  assert.equal(painel.voceDeveCentavos, 5000);
  assert.equal('saldoLiquidoCentavos' in painel, false);
});

test('sessão compartilha referência original e pendência atual do grupo com distinção explícita', () => {
  const grupo = divida();
  const h = decidir(grupo, declarado(grupo), 'pagamento_confirmado');
  const texto = textoParaCompartilharSessao(grupo, 'encontro', h);
  assert.match(texto, /Referência original da sessão, antes dos pagamentos/);
  assert.match(texto, /R\$ 33,33/);
  const atual = texto.slice(texto.indexOf('Pendências atuais de'));
  assert.match(atual, /Pessoa 2 → Pessoa 1: R\$ 13,33/);
  assert.doesNotMatch(atual, /•.*R\$ 33,33/);
  assert.equal(texto.includes('\\n'), false);
});

test('a projeção usa a diferença dos totais em centavos inteiros', () => {
  for (const [teDevemCentavos, voceDeveCentavos, esperado] of [
    [8000, 10000, -2000],
    [10000, 8000, 2000],
    [10000, 10000, 0],
    [0, 0, 0],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, 1],
  ]) {
    assert.equal(saldoLiquidoPrevisto({ teDevemCentavos, voceDeveCentavos }), esperado);
  }
});
