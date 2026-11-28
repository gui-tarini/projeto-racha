import assert from 'node:assert/strict';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { registrarDespesa, sugerirConsumidores } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { cadastrarParticipante, renomearGrupo, renomearParticipante } from '../src/domain/grupos.ts';
import { encerrarSessao, iniciarSessao, registrarEntrada, registrarSaida } from '../src/domain/sessoes.ts';
import { GestorGrupos } from '../src/features/gestor-grupos.ts';
import { reaisParaCentavos } from '../src/features/valores.ts';
import { BAR } from './fixtures/bar.mjs';
import { criarContexto, dadosDespesa, dadosDespesaPercentual } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

test('fluxo usado pelas telas persiste o bar, recupera parcelas e mantém saldos após encerramento', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  await gestor.criar(BAR.grupo);
  for (const participante of BAR.participantes) await gestor.atualizar(BAR.grupo.id, (g) => cadastrarParticipante(g, participante));
  await gestor.atualizar(BAR.grupo.id, (g) => iniciarSessao(g, BAR.sessao));
  for (const id of ['ana', 'bruno']) await gestor.atualizar(BAR.grupo.id, (g) => registrarEntrada(g, BAR.sessao.id, id, BAR.sessao.inicioEm));
  assert.deepEqual(sugerirConsumidores(gestor.listar()[0], BAR.sessao.id, BAR.despesas[0].ocorridaEm), ['ana', 'bruno']);
  await gestor.atualizar(BAR.grupo.id, (g) => registrarDespesa(g, { ...BAR.despesas[0], valorCentavos: reaisParaCentavos('100,00') }));
  for (const id of ['carla', 'diego']) await gestor.atualizar(BAR.grupo.id, (g) => registrarEntrada(g, BAR.sessao.id, id, BAR.chegadaPosterior));
  await gestor.atualizar(BAR.grupo.id, (g) => registrarDespesa(g, { ...BAR.despesas[1], valorCentavos: reaisParaCentavos('100') }));
  const depois = new GestorGrupos(await criarRepositorioGrupos(banco));
  await depois.carregar();
  assert.deepEqual(calcularResumoFinanceiro(depois.listar()[0]).map((item) => item.consumoCentavos), [7500, 7500, 2500, 2500]);
  for (const p of BAR.participantes) await depois.atualizar(BAR.grupo.id, (g) => registrarSaida(g, BAR.sessao.id, p.id, BAR.saida));
  await depois.atualizar(BAR.grupo.id, (g) => encerrarSessao(g, BAR.sessao.id, BAR.encerramento));
  await depois.atualizar(BAR.grupo.id, (g) => renomearParticipante(g, 'ana', 'Nome atualizado'));
  const final = new GestorGrupos(repo);
  await final.carregar();
  const grupo = final.listar()[0];
  assert.deepEqual(grupo, depois.listar()[0]);
  assert.deepEqual(calcularResumoFinanceiro(grupo).map((item) => item.saldoCentavos), [2500, 2500, -2500, -2500]);
  assert.deepEqual(grupo.despesas[0].consumidoresIds, ['ana', 'bruno']);
  assert.equal(sugerirAcertos(grupo).length, 2);
});

test('fila usa a versão mais recente para duas alterações concorrentes', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const gestor = new GestorGrupos(await criarRepositorioGrupos(banco));
  await gestor.criar({ id: 'grupo', nome: 'Grupo' });
  await Promise.all([
    gestor.atualizar('grupo', (g) => cadastrarParticipante(g, { id: 'p1', nome: 'Primeira pessoa' })),
    gestor.atualizar('grupo', (g) => cadastrarParticipante(g, { id: 'p2', nome: 'Segunda pessoa' })),
  ]);
  assert.equal(gestor.listar()[0].participantes.length, 2);
});

test('erro de gravação não publica estado, não perde dados e permite tentar novamente', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  let falhar = false;
  const gestor = new GestorGrupos({
    listar: () => repo.listar(),
    salvar: (grupo, versao) => falhar ? Promise.reject(new Error('Disco indisponível')) : repo.salvar(grupo, versao),
  });
  await gestor.criar({ id: 'grupo', nome: 'Original' });
  falhar = true;
  await assert.rejects(gestor.atualizar('grupo', (g) => renomearGrupo(g, 'Não salvo')), /Disco indisponível/);
  assert.equal(gestor.listar()[0].nome, 'Original');
  assert.equal((await repo.listar())[0].grupo.nome, 'Original');
  await assert.rejects(gestor.criar({ id: 'outro', nome: 'Não salvo' }));
  assert.equal(gestor.listar().length, 1);
  falhar = false;
  await gestor.atualizar('grupo', (g) => renomearGrupo(g, 'Salvo'));
  assert.equal(gestor.listar()[0].nome, 'Salvo');
  await assert.rejects(gestor.atualizar('ausente', (g) => g), /não encontrado/);
  await assert.rejects(gestor.atualizar('grupo', (g) => ({ ...g, id: 'outro' })), /trocar o ID/);
});

test('gestor persiste modalidades combinadas e não publica uma configuração percentual inconsistente', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const inicial = registrarDespesa(criarContexto(), dadosDespesa());
  await repo.salvar(inicial, null);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  await gestor.atualizar(inicial.id, (g) => registrarDespesa(g, dadosDespesaPercentual({ id: 'percentual', pagadorId: 'p4' })));
  const confirmado = gestor.listar()[0];
  await assert.rejects(gestor.atualizar(inicial.id, (g) => {
    const copia = structuredClone(g);
    copia.despesas[1].rateio.participantes[0].percentualPontosBase = 0;
    return copia;
  }));
  assert.strictEqual(gestor.listar()[0], confirmado);
  const reaberto = new GestorGrupos(await criarRepositorioGrupos(banco));
  await reaberto.carregar();
  assert.deepEqual(reaberto.listar()[0], confirmado);
  assert.deepEqual(calcularResumoFinanceiro(confirmado).map((p) => p.saldoCentavos), [103, -85, -84, 66]);
  assert.deepEqual(sugerirAcertos(reaberto.listar()[0]), sugerirAcertos(confirmado));
});
