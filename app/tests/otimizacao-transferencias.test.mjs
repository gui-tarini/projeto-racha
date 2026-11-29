import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularSaldosPendentes, criarHistoricoAcertos, registrarEventoAcerto, sugerirAcertosPendentes } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { LIMITE_PARTICIPANTES_EXATOS, otimizarTransferencias, sugerirAcertosOtimizados, sugerirAcertosOtimizadosFlexiveis } from '../src/domain/otimizacao-transferencias.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

function saldos(valores) {
  return valores.map((saldoPendenteCentavos, indice) => ({ participanteId: `p${indice}`, saldoPendenteCentavos }));
}

function conferir(entrada, plano, grupoId = 'g') {
  const restantes = new Map(entrada.map((s) => [s.participanteId, BigInt(s.saldoPendenteCentavos)]));
  for (const t of plano) {
    assert.equal(t.grupoId, grupoId);
    assert.ok(Number.isSafeInteger(t.valorCentavos) && t.valorCentavos > 0);
    assert.ok(restantes.get(t.deParticipanteId) < 0n);
    assert.ok(restantes.get(t.paraParticipanteId) > 0n);
    const valor = BigInt(t.valorCentavos);
    restantes.set(t.deParticipanteId, restantes.get(t.deParticipanteId) + valor);
    restantes.set(t.paraParticipanteId, restantes.get(t.paraParticipanteId) - valor);
    assert.ok(restantes.get(t.deParticipanteId) <= 0n);
    assert.ok(restantes.get(t.paraParticipanteId) >= 0n);
  }
  assert.ok([...restantes.values()].every((valor) => valor === 0n));
}

/** Oráculo independente: enumera valores inteiros de todas as células de uma matriz de pagamentos. */
function minimoPorEnumeracao(debitos, valoresCredores) {
  const creditos = [...valoresCredores];
  let minimo = Infinity;
  function visitar(devedor, credor, restante, usadas) {
    if (usadas >= minimo) return;
    if (devedor === debitos.length) {
      if (creditos.every((valor) => valor === 0)) minimo = usadas;
      return;
    }
    if (credor === creditos.length) {
      if (restante === 0) visitar(devedor + 1, 0, debitos[devedor + 1] ?? 0, usadas);
      return;
    }
    for (let valor = 0; valor <= Math.min(restante, creditos[credor]); valor++) {
      creditos[credor] -= valor;
      visitar(devedor, credor + 1, restante - valor, usadas + (valor > 0 ? 1 : 0));
      creditos[credor] += valor;
    }
  }
  visitar(0, 0, debitos[0], 0);
  return minimo;
}

function grupoComRotasCruzadas() {
  let grupo = criarContexto(4);
  for (const [id, valorCentavos, pagadorId, consumidor] of [
    ['a', 2000, 'p3', 'p1'], ['b', 1000, 'p3', 'p2'], ['c', 2000, 'p4', 'p2'],
  ]) grupo = registrarDespesa(grupo, dadosDespesa({ id, valorCentavos, pagadorId, consumidoresIds: [consumidor] }));
  return grupo;
}

function evento(grupo, historico, dados) {
  return registrarEventoAcerto(grupo, historico, { ocorridoEm: '2032-06-15T20:00:00Z', ...dados }, historico.versao);
}

function pagar(grupo, valorCentavos, origem = 'p1', destino = 'p3') {
  let h = criarHistoricoAcertos(grupo.id);
  h = evento(grupo, h, { id: 'd', operacaoId: 'pagamento', tipo: 'pagamento_declarado', autorId: origem,
    deParticipanteId: origem, paraParticipanteId: destino, valorCentavos });
  return evento(grupo, h, { id: 'c', operacaoId: 'pagamento', tipo: 'pagamento_confirmado', autorId: destino });
}

test('o exemplo Ana/Bruno/Carla/Diego usa duas transferências e conserva cada saldo', () => {
  const entrada = saldos([-2000, -3000, 2000, 3000]);
  const r = otimizarTransferencias('g', entrada);
  assert.equal(r.transferencias.length, 2);
  assert.equal(r.transferenciasAtuais.length, 2); // Esta ordem já era ótima no algoritmo atual.
  assert.equal(r.otimoComprovado, true);
  conferir(entrada, r.transferencias);
});

test('reduz de três para duas transferências quando a ordem dos credores cruza valores', () => {
  const entrada = saldos([-2000, -3000, 3000, 2000]);
  const r = otimizarTransferencias('g', entrada);
  assert.equal(r.transferenciasAtuais.length, 3);
  assert.equal(r.transferencias.length, 2);
  assert.equal(r.metodo, 'exato');
  assert.equal(r.otimoComprovado, true);
  assert.deepEqual(r.transferencias.map((t) => t.valorCentavos).sort((a, b) => a - b), [2000, 3000]);
  conferir(entrada, r.transferencias);
});

test('certifica ótimo acima do limite inferior simples quando nenhum subconjunto próprio soma zero', () => {
  const entrada = saldos([-6, -6, -6, 5, 5, 8]);
  const r = otimizarTransferencias('g', entrada, 'exata');
  assert.equal(r.limiteInferiorTransferencias, 3);
  assert.equal(r.transferencias.length, 5);
  assert.equal(r.otimoComprovado, true);
  conferir(entrada, r.transferencias);
});

test('busca exata coincide com enumeração independente de todas as matrizes em 297 casos', () => {
  let casos = 0;
  for (let a = 1; a <= 3; a++) for (let b = 1; b <= 3; b++) for (let c = 1; c <= 3; c++) {
    const total = a + b + c;
    for (let x = 1; x < total - 1; x++) for (let y = 1; y < total - x; y++) {
      const creditos = [x, y, total - x - y];
      const entrada = saldos([-a, -b, -c, ...creditos]);
      const r = otimizarTransferencias('g', entrada, 'exata');
      assert.equal(r.transferencias.length, minimoPorEnumeracao([a, b, c], creditos));
      assert.ok(r.transferencias.length <= r.transferenciasAtuais.length);
      conferir(entrada, r.transferencias);
      casos++;
    }
  }
  assert.equal(casos, 297);
});

test('modo atual permanece disponível e não afirma ótimo quando não há prova', () => {
  const entrada = saldos([-20, -30, 30, 20]);
  const r = otimizarTransferencias('g', entrada, 'atual');
  assert.equal(r.metodo, 'atual');
  assert.equal(r.otimoComprovado, false);
  assert.equal(r.estadosExatosAvaliados, 0);
  assert.deepEqual(r.transferencias, r.transferenciasAtuais);
  assert.equal(r.transferencias.length, 3);
});

test('heurística melhora o caso cruzado sem executar busca combinatória', () => {
  const entrada = saldos([-20, -30, 30, 20]);
  const r = otimizarTransferencias('g', entrada, 'heuristica');
  assert.equal(r.metodo, 'heuristico');
  assert.equal(r.transferencias.length, 2);
  assert.equal(r.estadosExatosAvaliados, 0);
  assert.equal(r.otimoComprovado, true); // Duas transferências atingem o limite inferior.
  conferir(entrada, r.transferencias);
});

test('documenta a limitação heurística: pode usar quatro transferências onde o ótimo é três', () => {
  const entrada = saldos([-6, -4, 4, 3, 3]);
  const h = otimizarTransferencias('g', entrada, 'heuristica');
  const e = otimizarTransferencias('g', entrada, 'exata');
  assert.equal(h.transferencias.length, 4);
  assert.equal(h.otimoComprovado, false);
  assert.equal(e.transferencias.length, 3);
  conferir(entrada, h.transferencias);
});

test('mantém o plano atual quando ordenar por valor seria pior ou não trouxer ganho', () => {
  const entrada = saldos([-4, -6, 4, 3, 3]);
  const h = otimizarTransferencias('g', entrada, 'heuristica');
  assert.equal(h.metodo, 'atual');
  assert.equal(h.transferencias.length, 3);
  assert.deepEqual(h.transferencias, h.transferenciasAtuais);
  const empate = otimizarTransferencias('g', saldos([-10, -10, 10, 10]), 'heuristica');
  assert.deepEqual(empate.transferencias, empate.transferenciasAtuais);
});

test('executa até 65535 estados para 16 ativos e ignora zeros somente depois de validá-los', () => {
  assert.equal(LIMITE_PARTICIPANTES_EXATOS, 16);
  const entrada = saldos([...Array(8).fill(-1), ...Array(8).fill(1), ...Array(30).fill(0)]);
  const r = otimizarTransferencias('g', entrada);
  assert.equal(r.participantesAtivos, 16);
  assert.equal(r.estadosExatosAvaliados, 65535);
  assert.equal(r.transferencias.length, 8);
  conferir(entrada, r.transferencias);
});

test('acima de 16 ativos auto usa alternativa limitada e exata explícita é rejeitada', () => {
  const entrada = saldos([...Array(8).fill(-2), ...Array(8).fill(1), 8]);
  const r = otimizarTransferencias('g', entrada);
  assert.notEqual(r.metodo, 'exato');
  assert.equal(r.estadosExatosAvaliados, 0);
  assert.ok(r.transferencias.length <= r.transferenciasAtuais.length);
  conferir(entrada, r.transferencias);
  assert.throws(() => otimizarTransferencias('g', entrada, 'exata'), /no máximo 16/);
});

test('dez mil participantes usam heurística sem recursão ou tabelas exponenciais', () => {
  const valores = Array.from({ length: 5000 }, (_, i) => i + 1);
  const entrada = saldos([...valores.map((v) => -v), ...valores.slice().reverse()]);
  const r = otimizarTransferencias('g', entrada);
  assert.equal(r.estadosExatosAvaliados, 0);
  assert.equal(r.transferencias.length, 5000);
  assert.equal(r.otimoComprovado, true);
  conferir(entrada, r.transferencias);
});

test('preserva um centavo e não arredonda dentro da otimização', () => {
  for (const valores of [[-1, 1], [-1, -2, 2, 1], [-3333, 3333]]) {
    const entrada = saldos(valores);
    const r = otimizarTransferencias('g', entrada);
    conferir(entrada, r.transferencias);
    assert.equal(r.transferencias.reduce((soma, t) => soma + t.valorCentavos, 0), valores.filter((v) => v > 0).reduce((a, b) => a + b, 0));
  }
});

test('conserva limites seguros mesmo quando totais de subconjuntos excedem MAX_SAFE_INTEGER', () => {
  for (const valores of [
    [-Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
    [-Number.MAX_SAFE_INTEGER, -1, 1, Number.MAX_SAFE_INTEGER],
    [...Array(8).fill(-Number.MAX_SAFE_INTEGER), ...Array(8).fill(Number.MAX_SAFE_INTEGER)],
  ]) {
    const entrada = saldos(valores);
    for (const estrategia of ['auto', 'heuristica', 'atual']) conferir(entrada, otimizarTransferencias('g', entrada, estrategia).transferencias);
  }
});

test('lista vazia ou todos zerados não gera transferências', () => {
  for (const entrada of [[], saldos([0, 0])]) {
    for (const estrategia of ['auto', 'atual', 'exata', 'heuristica']) {
      const r = otimizarTransferencias('g', entrada, estrategia);
      assert.deepEqual(r.transferencias, []);
      assert.equal(r.participantesAtivos, 0);
      assert.equal(r.otimoComprovado, true);
    }
  }
});

test('empates seguem a ordem de entrada e as mesmas entradas produzem o mesmo plano', () => {
  const entrada = saldos([-10, -10, 10, 10]);
  entrada.forEach((p, i) => { p.participanteId = ['z', 'a', 'y', 'b'][i]; });
  for (const estrategia of ['auto', 'exata', 'heuristica', 'atual']) {
    const primeira = otimizarTransferencias('g', entrada, estrategia);
    assert.equal(primeira.transferencias[0].deParticipanteId, 'z');
    assert.equal(primeira.transferencias[0].paraParticipanteId, 'y');
    assert.deepEqual(otimizarTransferencias('g', structuredClone(entrada), estrategia), primeira);
  }
});

test('não modifica ou congela entradas e retorna planos novos imutáveis', () => {
  const entrada = saldos([-20, -30, 30, 20]);
  const antes = structuredClone(entrada);
  const r = otimizarTransferencias('g', entrada);
  assert.deepEqual(entrada, antes);
  assert.equal(Object.isFrozen(entrada), false);
  assert.equal(Object.isFrozen(entrada[0]), false);
  const congelada = Object.freeze(entrada.map(Object.freeze));
  assert.deepEqual(otimizarTransferencias('g', congelada), r);
  assert.throws(() => { r.metodo = 'atual'; }, TypeError);
  assert.throws(() => r.transferencias.push(r.transferencias[0]), TypeError);
  assert.throws(() => { r.transferencias[0].valorCentavos = 1; }, TypeError);
  assert.throws(() => { r.transferenciasAtuais[0].valorCentavos = 1; }, TypeError);
});

test('ausência de solução válida é erro, sem compensar artificialmente centavos', () => {
  for (const valores of [[1], [-1], [-10, 9], [Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER + 1]]) {
    for (const estrategia of ['auto', 'atual', 'heuristica', 'exata']) {
      assert.throws(() => otimizarTransferencias('g', saldos(valores), estrategia), /soma dos saldos deve ser zero/);
    }
  }
});

test('rejeita formatos, identificadores, estratégias e números inválidos', () => {
  for (const entrada of [null, undefined, {}, 'saldos', new Array(2), [null], [undefined], [[]]]) {
    assert.throws(() => otimizarTransferencias('g', entrada), TypeError);
  }
  for (const id of ['', '  ', null, 1]) {
    assert.throws(() => otimizarTransferencias(id, []), TypeError);
    assert.throws(() => otimizarTransferencias('g', [{ participanteId: id, saldoPendenteCentavos: 0 }]), TypeError);
  }
  assert.throws(() => otimizarTransferencias('g', [{ participanteId: 'a', saldoPendenteCentavos: 0 }, { participanteId: 'a', saldoPendenteCentavos: 0 }]), /duplicado/);
  for (const valor of [1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER - 1, null, '0', 0n, true]) {
    assert.throws(() => otimizarTransferencias('g', [{ participanteId: 'a', saldoPendenteCentavos: valor }]), RangeError);
  }
  for (const estrategia of ['EXATA', '', null, 1, {}]) assert.throws(() => otimizarTransferencias('g', [], estrategia), RangeError);
});

test('integra saldos da Issue #18 e compara a referência com o algoritmo existente', () => {
  const grupo = grupoComRotasCruzadas();
  const historico = criarHistoricoAcertos(grupo.id);
  const antes = JSON.stringify({ grupo, historico });
  const r = sugerirAcertosOtimizados(grupo, historico);
  assert.deepEqual(r.transferenciasAtuais, sugerirAcertosPendentes(grupo, historico));
  assert.equal(r.transferenciasAtuais.length, 3);
  assert.equal(r.transferencias.length, 2);
  conferir(calcularSaldosPendentes(grupo, historico), r.transferencias, grupo.id);
  assert.equal(JSON.stringify({ grupo, historico }), antes);
});

test('declaração de pagamento não confirmado não reduz a dívida otimizada', () => {
  const grupo = grupoComRotasCruzadas();
  const vazio = criarHistoricoAcertos(grupo.id);
  const h = evento(grupo, vazio, { id: 'd', operacaoId: 'p', tipo: 'pagamento_declarado', autorId: 'p1',
    deParticipanteId: 'p1', paraParticipanteId: 'p3', valorCentavos: 1000 });
  assert.deepEqual(sugerirAcertosOtimizados(grupo, h), sugerirAcertosOtimizados(grupo, vazio));
});

test('pagamento parcial é considerado uma única vez e o histórico não muda na otimização', () => {
  const grupo = grupoComRotasCruzadas();
  const h = pagar(grupo, 1000);
  const antes = JSON.stringify({ grupo, h });
  const r = sugerirAcertosOtimizados(grupo, h);
  const entrada = calcularSaldosPendentes(grupo, h);
  assert.deepEqual(entrada.map((p) => p.saldoPendenteCentavos), [-1000, -3000, 2000, 2000]);
  assert.equal(r.transferencias.length, 3);
  conferir(entrada, r.transferencias, grupo.id);
  assert.deepEqual(sugerirAcertosOtimizados(grupo, h), r);
  assert.equal(JSON.stringify({ grupo, h }), antes);
});

test('perdão proposto não quita; somente ajuste aceito reduz os saldos consumidos pelo otimizador', () => {
  const grupo = grupoComRotasCruzadas();
  let h = pagar(grupo, 1967);
  h = evento(grupo, h, { id: 'a', operacaoId: 'ajuste', tipo: 'ajuste_proposto', autorId: 'p1',
    deParticipanteId: 'p1', paraParticipanteId: 'p3', valorCentavos: 33, motivo: 'Centavos' });
  const proposta = sugerirAcertosOtimizados(grupo, h);
  assert.ok(proposta.transferencias.some((t) => t.deParticipanteId === 'p1'));
  h = evento(grupo, h, { id: 'aceite', operacaoId: 'ajuste', tipo: 'ajuste_aceito', autorId: 'p3' });
  const antes = JSON.stringify(h);
  const r = sugerirAcertosOtimizados(grupo, h);
  assert.deepEqual(calcularSaldosPendentes(grupo, h).map((p) => p.saldoPendenteCentavos), [0, -3000, 1000, 2000]);
  assert.equal(r.transferencias.length, 2);
  assert.ok(r.transferencias.every((t) => t.deParticipanteId === 'p2'));
  conferir(calcularSaldosPendentes(grupo, h), r.transferencias, grupo.id);
  assert.equal(JSON.stringify(h), antes);
});

test('novas despesas podem inverter a rota sem reaplicar confirmação antiga', () => {
  let grupo = registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos: 3333, consumidoresIds: ['p2'] }));
  const h = pagar(grupo, 2000, 'p2', 'p1');
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'nova', valorCentavos: 4000, pagadorId: 'p2', consumidoresIds: ['p1'], ocorridaEm: '2032-06-15T21:00:00Z' }));
  const r = sugerirAcertosOtimizados(grupo, h);
  assert.deepEqual(r.transferencias, [{ grupoId: grupo.id, deParticipanteId: 'p1', paraParticipanteId: 'p2', valorCentavos: 2667 }]);
});

test('integra modo Exato/Leve depois do plano mínimo e preserva pendência/excedente', () => {
  for (const [valorCentavos, recomendado, pendente, excedente] of [[3333, 3300, 33, 0], [3399, 3400, 0, 1], [1, 1, 0, 0]]) {
    const grupo = registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos, consumidoresIds: ['p2'] }));
    const h = criarHistoricoAcertos(grupo.id);
    const antes = JSON.stringify({ grupo, h });
    const leve = sugerirAcertosOtimizadosFlexiveis(grupo, h, 'leve');
    assert.equal(leve.plano.transferencias[0].valorCentavos, valorCentavos);
    assert.equal(leve.sugestoes[0].valorRecomendadoCentavos, recomendado);
    assert.equal(leve.sugestoes[0].diferencaPendenteCentavos, pendente);
    assert.equal(leve.sugestoes[0].excedenteSugeridoCentavos, excedente);
    assert.equal(sugerirAcertosOtimizadosFlexiveis(grupo, h).sugestoes[0].valorRecomendadoCentavos, valorCentavos);
    assert.equal(JSON.stringify({ grupo, h }), antes);
  }
});

test('histórico inválido ou de outro grupo é rejeitado antes de gerar sugestões', () => {
  const grupo = grupoComRotasCruzadas();
  assert.throws(() => sugerirAcertosOtimizados(grupo, criarHistoricoAcertos('outro')), /grupos/);
  const h = structuredClone(pagar(grupo, 1000));
  h.eventos[1].autorId = 'p1';
  assert.throws(() => sugerirAcertosOtimizados(grupo, h), /autorizado/);
});
