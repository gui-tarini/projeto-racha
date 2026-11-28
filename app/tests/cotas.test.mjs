import assert from 'node:assert/strict';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { restaurarGrupo } from '../src/data/restaurar-grupo.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { definirAcompanhantes, renomearParticipante } from '../src/domain/grupos.ts';
import { ratearPorCotas } from '../src/domain/rateio-igualitario.ts';
import { encerrarSessao, registrarEntrada } from '../src/domain/sessoes.ts';
import { tamanhoFonteValor } from '../src/features/valores.ts';
import { criarContexto, dadosDespesa, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

const valores = (parcelas) => parcelas.map((p) => p.valorCentavos);
const conta = (alteracoes) => dadosDespesa({ valorCentavos: 9000, consumidoresIds: ['p1', 'p2'], ...alteracoes });

test('cotas preservam o total e distribuem centavos pela ordem, um por cota', () => {
  assert.deepEqual(valores(ratearPorCotas(9000, ['a', 'b'], [2, 1])), [6000, 3000]);
  assert.deepEqual(valores(ratearPorCotas(101, ['a', 'b'], [2, 1])), [68, 33]);
  assert.deepEqual(valores(ratearPorCotas(2, ['a', 'b'], [3, 1])), [2, 0]);
  assert.deepEqual(valores(ratearPorCotas(0, ['a', 'b'], [2, 2])), [0, 0]);
  for (let total = 0; total <= 60; total++) {
    assert.equal(valores(ratearPorCotas(total, ['a', 'b', 'c'], [3, 1, 2])).reduce((s, v) => s + v, 0), total);
  }
});

test('cotas inválidas e lista vazia são rejeitadas', () => {
  for (const cotas of [[1], [0, 1], [1.5, 1], [-1, 1], [22, 1], ['2', 1]]) {
    assert.throws(() => ratearPorCotas(100, ['a', 'b'], cotas), RangeError);
  }
  assert.throws(() => ratearPorCotas(100, [], []), /ao menos um/);
  for (const quantidade of [-1, 0.5, 21, NaN]) {
    assert.throws(() => definirAcompanhantes(criarContexto(), 'p1', quantidade), /Acompanhantes/);
  }
});

test('acompanhante conta sozinho no rateio e no acerto sem virar participante', () => {
  const base = definirAcompanhantes(criarContexto(), 'p1', 1);
  assert.equal(base.participantes.length, 4);
  const grupo = registrarDespesa(base, conta({ pagadorId: 'p2' }));
  assert.deepEqual(grupo.despesas[0].cotas, [2, 1]);
  assert.deepEqual(valores(grupo.despesas[0].parcelas), [6000, 3000]);
  assert.deepEqual(sugerirAcertos(grupo).map((a) => [a.deParticipanteId, a.paraParticipanteId, a.valorCentavos]),
    [['p1', 'p2', 6000]]);
});

test('exceção vale só na despesa; mudar a pessoa não altera lançamentos antigos', () => {
  let grupo = definirAcompanhantes(criarContexto(), 'p1', 1);
  grupo = registrarDespesa(grupo, conta({ id: 'sem-acompanhante', cotas: [1, 1] }));
  grupo = registrarDespesa(grupo, conta({ id: 'normal' }));
  grupo = definirAcompanhantes(grupo, 'p1', 0);
  grupo = renomearParticipante(grupo, 'p1', 'Outro nome');
  grupo = registrarDespesa(grupo, conta({ id: 'depois' }));
  assert.deepEqual(grupo.despesas.map((d) => valores(d.parcelas)), [[4500, 4500], [6000, 3000], [4500, 4500]]);
  assert.equal('cotas' in grupo.despesas[0], false);
  assert.equal('acompanhantes' in grupo.participantes[0], false);
  assert.equal(calcularResumoFinanceiro(grupo)[0].consumoCentavos, 15000);
  // A reconstrução não pode aplicar o acompanhante atual a uma conta antiga.
  const atual = definirAcompanhantes(grupo, 'p1', 3);
  assert.deepEqual(restaurarGrupo(JSON.parse(JSON.stringify(atual))), atual);
});

test('adulterar cotas gravadas é detectado', () => {
  const grupo = registrarDespesa(definirAcompanhantes(criarContexto(), 'p1', 1), conta());
  const adulterado = JSON.parse(JSON.stringify(grupo));
  adulterado.despesas[0].cotas = [1, 1];
  assert.throws(() => restaurarGrupo(adulterado), /inconsistentes/);
});

test('acompanhantes, cotas e encerramento sem saídas sobrevivem ao SQLite', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repositorio = await criarRepositorioGrupos(banco);
  let grupo = definirAcompanhantes(criarContexto(), 'p1', 2);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p1', INICIO);
  grupo = registrarDespesa(grupo, conta({ ocorridaEm: DEPOIS }));
  // p2 chega no mesmo instante do encerramento.
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', FIM);
  grupo = encerrarSessao(grupo, SESSAO_ID, FIM);
  await repositorio.salvar(grupo, null);
  assert.deepEqual((await repositorio.listar())[0].grupo, grupo);
});

test('campo de valor reduz a fonte conforme o número cresce', () => {
  assert.equal(tamanhoFonteValor(''), 44);
  assert.equal(tamanhoFonteValor('1000,00'), 44);
  assert.equal(tamanhoFonteValor('1000000,00'), 34);
  assert.equal(tamanhoFonteValor('10000000000,00'), 26);
});
