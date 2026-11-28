import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { restaurarGrupo } from '../src/data/restaurar-grupo.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { encerrarSessao } from '../src/domain/sessoes.ts';
import { criarContexto, dadosDespesa, dadosDespesaPercentual, FIM, SESSAO_ID } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

function grupoLegado() {
  const grupo = structuredClone(registrarDespesa(criarContexto(), dadosDespesa()));
  delete grupo.despesas[0].rateio;
  return grupo;
}

async function gravarBancoV1(banco, grupo) {
  // Reproduz o esquema e o JSON antigos, sem passar pelo escritor novo.
  await banco.execAsync(`
    CREATE TABLE grupos (
      id TEXT PRIMARY KEY NOT NULL,
      versao INTEGER NOT NULL CHECK (versao > 0),
      conteudo TEXT NOT NULL CHECK (json_valid(conteudo))
    );
    PRAGMA user_version = 1;
  `);
  await banco.runAsync('INSERT INTO grupos (id, versao, conteudo) VALUES (?, ?, ?)', [grupo.id, 7, JSON.stringify(grupo)]);
}

test('migra v1 para v2 sem reescrever JSON, versões de registros, parcelas ou tabelas', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const legado = grupoLegado();
  const original = JSON.stringify(legado);
  await gravarBancoV1(banco, legado);
  const colunas = await banco.getAllAsync('PRAGMA table_info(grupos)');
  const repo = await criarRepositorioGrupos(banco);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 2);
  assert.deepEqual(await banco.getAllAsync('PRAGMA table_info(grupos)'), colunas);
  const [registro] = await repo.listar();
  assert.equal(registro.versao, 7);
  assert.deepEqual(registro.grupo.despesas[0].rateio, { modalidade: 'igualitario' });
  assert.deepEqual(registro.grupo.despesas[0].parcelas, [
    { participanteId: 'p2', valorCentavos: 52 }, { participanteId: 'p3', valorCentavos: 51 },
  ]);
  const linhasAntigas = await banco.getAllAsync('SELECT conteudo, versao FROM grupos');
  assert.deepEqual(linhasAntigas.map((linha) => ({ ...linha })), [{ conteudo: original, versao: 7 }]);
  assert.equal(JSON.stringify(legado), original);

  const misto = registrarDespesa(registro.grupo, dadosDespesaPercentual({ id: 'nova' }));
  const salvo = await repo.salvar(misto, registro.versao);
  assert.equal(salvo.versao, 8);
  assert.deepEqual(salvo.grupo.despesas[0].parcelas, legado.despesas[0].parcelas);
  const [linha] = await banco.getAllAsync('SELECT conteudo FROM grupos');
  const json = JSON.parse(linha.conteudo);
  assert.deepEqual(json.despesas.map((d) => d.rateio.modalidade), ['igualitario', 'percentual']);
  assert.deepEqual(json.despesas[0].parcelas, legado.despesas[0].parcelas);
  assert.deepEqual((await repo.listar())[0].grupo, misto);
  await criarRepositorioGrupos(banco);
  assert.equal((await banco.getAllAsync('SELECT conteudo FROM grupos'))[0].conteudo, linha.conteudo);
});

test('falha na migração v1 faz rollback da versão sem alterar registros existentes', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const legado = grupoLegado();
  await gravarBancoV1(banco, legado);
  const original = await banco.getAllAsync('SELECT * FROM grupos');
  const executar = banco.execAsync;
  banco.execAsync = async (sql) => {
    await executar(sql);
    throw new Error('Falha simulada ao atualizar versão');
  };
  await assert.rejects(criarRepositorioGrupos(banco), /Falha simulada/);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 1);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), original);
  banco.execAsync = executar;
  const repo = await criarRepositorioGrupos(banco);
  assert.deepEqual((await repo.listar())[0].grupo.despesas[0].parcelas, legado.despesas[0].parcelas);
});

test('restaura JSON antigo repetidamente sem alterar a entrada nem normalizar parcelas divergentes', () => {
  const legado = grupoLegado();
  const original = JSON.stringify(legado);
  const restaurado = restaurarGrupo(legado);
  assert.deepEqual(restaurarGrupo(restaurado), restaurado);
  assert.equal(JSON.stringify(legado), original);
  assert.deepEqual(calcularResumoFinanceiro(restaurado), calcularResumoFinanceiro(legado));
  legado.despesas[0].parcelas[0].valorCentavos--;
  legado.despesas[0].parcelas[1].valorCentavos++;
  const adulterado = JSON.stringify(legado);
  assert.throws(() => restaurarGrupo(legado), /Parcelas armazenadas inconsistentes/);
  assert.equal(JSON.stringify(legado), adulterado);
});

test('SQLite em arquivo recupera ambas as modalidades, pesos, ordem, empates e saldos após reabrir', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'racha-rateio-'));
  const caminho = join(pasta, 'rateios.db');
  let banco = abrirBancoNode(caminho);
  try {
    const repo = await criarRepositorioGrupos(banco);
    let grupo = registrarDespesa(criarContexto(), dadosDespesa());
    grupo = registrarDespesa(grupo, dadosDespesaPercentual({ id: 'percentual', pagadorId: 'p4' }));
    const consumidoresIds = ['p4', 'p2', 'p3', 'p1'];
    grupo = registrarDespesa(grupo, dadosDespesaPercentual({
      id: 'empate', valorCentavos: 2, consumidoresIds,
      rateio: { modalidade: 'percentual', participantes: consumidoresIds.map((participanteId) => ({
        participanteId, percentualPontosBase: 2500,
      })) },
    }));
    grupo = encerrarSessao(grupo, SESSAO_ID, FIM);
    await repo.salvar(grupo, null);
    banco.nativo.close();
    banco = abrirBancoNode(caminho);
    const reaberto = await criarRepositorioGrupos(banco);
    const [registro] = await reaberto.listar();
    assert.deepEqual(registro.grupo, grupo);
    assert.deepEqual(registro.grupo.despesas[2].parcelas, [
      { participanteId: 'p4', valorCentavos: 1 }, { participanteId: 'p2', valorCentavos: 1 },
      { participanteId: 'p3', valorCentavos: 0 }, { participanteId: 'p1', valorCentavos: 0 },
    ]);
    assert.deepEqual(calcularResumoFinanceiro(registro.grupo), calcularResumoFinanceiro(grupo));
    assert.deepEqual(sugerirAcertos(registro.grupo), sugerirAcertos(grupo));
    assert.ok(Object.isFrozen(registro.grupo.despesas[1].rateio.participantes[0]));
    await reaberto.salvar(registro.grupo, registro.versao);
    assert.deepEqual((await reaberto.listar())[0].grupo, grupo);
  } finally {
    banco.nativo.close();
    unlinkSync(caminho);
    rmdirSync(pasta);
  }
});

test('SQLite preserva parcelas percentuais no zero, com 0% e no limite numérico seguro', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  for (const total of [0, 1, Number.MAX_SAFE_INTEGER]) {
    const dados = dadosDespesaPercentual({ valorCentavos: total });
    dados.rateio.participantes.forEach((p, i) => { p.percentualPontosBase = [0, 5000, 5000][i]; });
    const grupo = registrarDespesa(criarContexto(4, `grupo-${total}`), dados);
    await repo.salvar(grupo, null);
    const registro = (await repo.listar()).find((item) => item.grupo.id === grupo.id);
    assert.deepEqual(registro.grupo, grupo);
    const parcelas = registro.grupo.despesas[0].parcelas;
    assert.equal(parcelas[0].valorCentavos, 0);
    assert.equal(parcelas.reduce((soma, p) => soma + BigInt(p.valorCentavos), 0n), BigInt(total));
  }
});

test('não grava nem corrige JSON percentual corrompido, inclusive quando as parcelas somam o total', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const grupo = registrarDespesa(criarContexto(), dadosDespesaPercentual());
  await repo.salvar(grupo, null);
  for (const adulterar of [
    (d) => { d.rateio = null; },
    (d) => { d.rateio = {}; },
    (d) => { d.rateio.modalidade = 'futura'; },
    (d) => { d.rateio = { modalidade: 'igualitario', participantes: d.rateio.participantes }; },
    (d) => { delete d.rateio.participantes; },
    (d) => { d.rateio.participantes = []; },
    (d) => { d.rateio.participantes[0] = null; },
    (d) => { d.rateio.participantes[0].percentualPontosBase = '3333'; },
    (d) => { d.rateio.participantes[0].percentualPontosBase = -1; },
    (d) => { d.rateio.participantes[0].percentualPontosBase = 3333.5; },
    (d) => { d.rateio.participantes[0].percentualPontosBase = 3334; },
    (d) => { d.rateio.participantes[1].participanteId = 'p2'; },
    (d) => { d.rateio.participantes.reverse(); },
    (d) => { d.consumidoresIds.reverse(); },
    (d) => { d.rateio.participantes[0].participanteId = 'fora'; d.consumidoresIds[0] = 'fora'; },
    (d) => { d.parcelas[0].valorCentavos++; d.parcelas[2].valorCentavos--; },
    (d) => { d.parcelas.reverse(); },
    (d) => { delete d.rateio; },
  ]) {
    const copia = structuredClone(grupo);
    adulterar(copia.despesas[0]);
    const conteudo = JSON.stringify(copia);
    await banco.runAsync('UPDATE grupos SET conteudo = ? WHERE id = ?', [conteudo, grupo.id]);
    await assert.rejects(repo.listar());
    await assert.rejects(repo.salvar(copia, 1));
    const linhas = await banco.getAllAsync('SELECT conteudo, versao FROM grupos');
    assert.deepEqual(linhas.map((linha) => ({ ...linha })), [{ conteudo, versao: 1 }]);
  }
});

test('registro legado inconsistente permanece intacto no banco e bloqueia o carregamento', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const legado = grupoLegado();
  legado.despesas[0].parcelas[0].valorCentavos--;
  legado.despesas[0].parcelas[1].valorCentavos++;
  await gravarBancoV1(banco, legado);
  const original = await banco.getAllAsync('SELECT * FROM grupos');
  const repo = await criarRepositorioGrupos(banco);
  await assert.rejects(repo.listar(), /Parcelas armazenadas inconsistentes/);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), original);
});
