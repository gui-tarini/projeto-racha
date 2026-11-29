import assert from 'node:assert/strict';
import test from 'node:test';

import { criarHistoricoAcertos, registrarEventoAcerto } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { criarGrupo } from '../src/domain/grupos.ts';
import { acertosFlexiveisDaGalera, contaDaGalera, textoParaCompartilharAcertoFlexivel } from '../src/features/comanda.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

const evento = (grupo, historico, dados) => registrarEventoAcerto(grupo, historico, {
  ocorridoEm: '2032-06-15T20:00:00Z', ...dados,
}, historico.versao);

function divida() {
  return registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos: 3333, consumidoresIds: ['p2'] }));
}

function declarar(grupo, valorCentavos) {
  return evento(grupo, criarHistoricoAcertos(grupo.id), {
    id: 'declaracao', operacaoId: 'pagamento', tipo: 'pagamento_declarado', autorId: 'p2',
    deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos,
  });
}

test('a apresentação considera só pagamentos confirmados, sem reduzir a base original nem contar duas vezes', () => {
  const grupo = divida();
  const antes = JSON.stringify(grupo);
  const declarado = declarar(grupo, 2000);
  assert.equal(acertosFlexiveisDaGalera(grupo, 'exato', declarado)[0].valorExatoCentavos, 3333);
  const confirmado = evento(grupo, declarado, {
    id: 'confirmacao', operacaoId: 'pagamento', tipo: 'pagamento_confirmado', autorId: 'p1',
  });
  const eventosAntes = JSON.stringify(confirmado);
  for (let i = 0; i < 3; i++) {
    for (const estrategia of ['atual', 'auto']) {
      const exatos = acertosFlexiveisDaGalera(grupo, 'exato', confirmado, estrategia);
      const leves = acertosFlexiveisDaGalera(grupo, 'leve', confirmado, estrategia);
      assert.equal(exatos[0].valorRecomendadoCentavos, 1333);
      assert.equal(leves[0].valorRecomendadoCentavos, 1300);
      assert.equal(leves[0].diferencaPendenteCentavos, 33);
      const texto = textoParaCompartilharAcertoFlexivel(grupo.nome, contaDaGalera(grupo), leves, 'leve');
      assert.match(texto, /Exato: R\$ 13,33/);
      assert.match(texto, /Compartilhar não registra/);
      assert.doesNotMatch(texto, /Nenhum pagamento.*foi registrado/);
    }
  }
  assert.equal(contaDaGalera(grupo).acertos[0].valorCentavos, 3333);
  assert.equal(JSON.stringify(grupo), antes);
  assert.equal(JSON.stringify(confirmado), eventosAntes);
});

test('perdão proposto ou recusado preserva a pendência; somente aceite explícito zera as sugestões', () => {
  const grupo = divida();
  let historico = declarar(grupo, 3300);
  historico = evento(grupo, historico, {
    id: 'confirmacao', operacaoId: 'pagamento', tipo: 'pagamento_confirmado', autorId: 'p1',
  });
  historico = evento(grupo, historico, {
    id: 'proposta', operacaoId: 'ajuste', tipo: 'ajuste_proposto', autorId: 'p2',
    deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 33, motivo: 'Diferença final',
  });
  assert.equal(acertosFlexiveisDaGalera(grupo, 'leve', historico)[0].valorRecomendadoCentavos, 33);
  const recusado = evento(grupo, historico, {
    id: 'recusa', operacaoId: 'ajuste', tipo: 'ajuste_recusado', autorId: 'p1',
  });
  assert.equal(acertosFlexiveisDaGalera(grupo, 'exato', recusado)[0].valorExatoCentavos, 33);
  const aceito = evento(grupo, historico, {
    id: 'aceite', operacaoId: 'ajuste', tipo: 'ajuste_aceito', autorId: 'p1',
  });
  for (const modo of ['exato', 'leve']) assert.deepEqual(acertosFlexiveisDaGalera(grupo, modo, aceito, 'auto'), []);
  assert.equal(contaDaGalera(grupo).acertos[0].valorCentavos, 3333);
});

test('novas despesas podem inverter a direção do acerto sem perder nem reaplicar confirmações anteriores', () => {
  let grupo = divida();
  const historico = evento(grupo, declarar(grupo, 2000), {
    id: 'confirmacao', operacaoId: 'pagamento', tipo: 'pagamento_confirmado', autorId: 'p1',
  });
  grupo = registrarDespesa(grupo, dadosDespesa({
    id: 'nova', valorCentavos: 5000, pagadorId: 'p2', consumidoresIds: ['p1'], ocorridaEm: '2032-06-15T21:00:00Z',
  }));
  const [acerto] = acertosFlexiveisDaGalera(grupo, 'exato', historico, 'auto');
  assert.equal(acerto.de, 'Pessoa 1');
  assert.equal(acerto.para, 'Pessoa 2');
  assert.equal(acerto.valorExatoCentavos, 3667); // 5000 - (3333 - 2000).
  assert.equal(contaDaGalera(grupo).acertos[0].valorCentavos, 1667);
});

test('a adaptação mantém o plano atual como padrão e permite otimizar antes de arredondar', () => {
  let grupo = criarContexto(4);
  for (const [id, valorCentavos, pagadorId, consumidor] of [
    ['a', 2033, 'p3', 'p1'], ['b', 1000, 'p3', 'p2'], ['c', 2033, 'p4', 'p2'],
  ]) grupo = registrarDespesa(grupo, dadosDespesa({ id, valorCentavos, pagadorId, consumidoresIds: [consumidor] }));
  const antes = JSON.stringify(grupo);
  const historico = criarHistoricoAcertos(grupo.id);
  const atuais = acertosFlexiveisDaGalera(grupo, 'exato');
  assert.deepEqual(atuais.map((a) => ({ de: a.de, para: a.para, valorCentavos: a.valorExatoCentavos })), contaDaGalera(grupo).acertos);
  const otimizados = acertosFlexiveisDaGalera(grupo, 'exato', historico, 'auto');
  const leves = acertosFlexiveisDaGalera(grupo, 'leve', historico, 'auto');
  assert.equal(atuais.length, 3);
  assert.equal(otimizados.length, 2);
  assert.equal(otimizados.reduce((soma, a) => soma + a.valorExatoCentavos, 0), 5066);
  assert.deepEqual(leves.map((a) => a.valorExatoCentavos), otimizados.map((a) => a.valorExatoCentavos));
  for (const a of leves) assert.equal(a.valorRecomendadoCentavos + a.diferencaPendenteCentavos, a.valorExatoCentavos + a.excedenteSugeridoCentavos);
  assert.equal(JSON.stringify(grupo), antes);
});

test('a adaptação rejeita histórico de outro grupo ou inconsistente, sem recair nos saldos originais', () => {
  const grupo = divida();
  assert.throws(() => acertosFlexiveisDaGalera(grupo, 'exato', criarHistoricoAcertos('outro')), /misturar/);
  assert.throws(() => acertosFlexiveisDaGalera(grupo, 'leve', { grupoId: grupo.id, versao: 1, eventos: [] }), /Versão/);
});

test('grupo vazio não inventa acertos nos dois modos e nas duas estratégias', () => {
  const grupo = criarGrupo({ id: 'vazio', nome: 'Vazio' });
  for (const modo of ['exato', 'leve']) {
    for (const estrategia of ['atual', 'auto']) {
      assert.deepEqual(acertosFlexiveisDaGalera(grupo, modo, criarHistoricoAcertos(grupo.id), estrategia), []);
    }
  }
});
