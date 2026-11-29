import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { restaurarGrupo } from '../src/data/restaurar-grupo.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro } from '../src/domain/financeiro.ts';
import { renomearGrupo } from '../src/domain/grupos.ts';
import { iniciarSessao, registrarEntrada, registrarSaida } from '../src/domain/sessoes.ts';
import { criarContexto, dadosDespesa, DEPOIS, FIM, INICIO, SESSAO_ID } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

test('SQLite real preserva um grupo completo depois de fechar e reabrir o arquivo', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'racha-teste-'));
  const caminho = join(pasta, 'teste.db');
  let banco = abrirBancoNode(caminho);
  try {
    const repo = await criarRepositorioGrupos(banco);
    let grupo = criarContexto();
    grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
    grupo = registrarDespesa(grupo, dadosDespesa());
    grupo = registrarSaida(grupo, SESSAO_ID, 'p2', FIM);
    await repo.salvar(grupo, null);
    banco.nativo.close();
    banco = abrirBancoNode(caminho);
    const reaberto = await criarRepositorioGrupos(banco);
    const [recuperado] = await reaberto.listar();
    assert.deepEqual(recuperado.grupo, grupo);
    assert.equal(recuperado.versao, 1);
    assert.deepEqual(calcularResumoFinanceiro(recuperado.grupo), calcularResumoFinanceiro(grupo));
    assert.ok(Object.isFrozen(recuperado.grupo.despesas[0].parcelas[0]));
  } finally {
    banco.nativo.close();
    unlinkSync(caminho);
    rmdirSync(pasta);
  }
});

test('gravação é atômica, parametrizada e não sobrescreve versão desatualizada', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const grupo = renomearGrupo(criarContexto(), "Bar'); DROP TABLE grupos; --");
  const criado = await repo.salvar(grupo, null);
  const novo = await repo.salvar(renomearGrupo(grupo, 'Novo nome'), criado.versao);
  assert.equal(novo.versao, 2);
  await assert.rejects(repo.salvar(grupo, criado.versao), /outra operação/);
  await assert.rejects(repo.salvar(grupo, null));
  assert.equal((await repo.listar())[0].grupo.nome, 'Novo nome');
  await assert.rejects(banco.runAsync('UPDATE grupos SET conteudo = ? WHERE id = ?', ['JSON inválido', grupo.id]));
  assert.equal((await repo.listar())[0].versao, 2);
});

test('migração é idempotente, transacional e recusa versões futuras', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const execOriginal = banco.execAsync;
  banco.execAsync = async (sql) => {
    await execOriginal(sql);
    throw new Error('Falha simulada de migração');
  };
  await assert.rejects(criarRepositorioGrupos(banco), /Falha simulada/);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 0);
  assert.deepEqual(await banco.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table'"), []);
  banco.execAsync = execOriginal;
  await criarRepositorioGrupos(banco);
  await criarRepositorioGrupos(banco);
  await banco.execAsync('PRAGMA user_version = 3');
  await assert.rejects(criarRepositorioGrupos(banco), /mais recente/);
});

test('reidratação rejeita IDs, referências, presenças, datas e parcelas corrompidas', () => {
  let grupo = registrarEntrada(criarContexto(), SESSAO_ID, 'p2', INICIO);
  grupo = registrarDespesa(grupo, dadosDespesa());
  const copia = () => JSON.parse(JSON.stringify(grupo));
  for (const adulterar of [
    (g) => { g.despesas[0].grupoId = 'outro'; },
    (g) => { g.despesas[0].sessaoId = 'inexistente'; },
    (g) => { g.despesas[0].parcelas[0].valorCentavos--; },
    (g) => { g.despesas.push(g.despesas[0]); },
    (g) => { g.participantes.push(g.participantes[0]); },
    (g) => { g.sessoes[0].presencas[0].entradaEm = 'hora'; },
    (g) => { g.sessoes[0].presencas.push(g.sessoes[0].presencas[0]); },
    (g) => { g.despesas[0].pagadorId = 'inexistente'; },
    (g) => { g.despesas[0].valorCentavos = 1.5; },
  ]) {
    const adulterado = copia();
    adulterar(adulterado);
    assert.throws(() => restaurarGrupo(adulterado));
  }
});

test('falha ao carregar registro corrompido é propagada, sem apagar o banco', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const conteudo = JSON.stringify({ formato: 2, grupo: { id: 'corrompido' }, historico: { grupoId: 'corrompido', versao: 0, eventos: [] } });
  await banco.runAsync('INSERT INTO grupos (id, versao, conteudo) VALUES (?, ?, ?)', ['corrompido', 1, conteudo]);
  await assert.rejects(repo.listar());
  assert.equal((await banco.getAllAsync('SELECT id FROM grupos')).length, 1);
});

test('reidratação preserva ordem entre sessões e retorno no instante da saída', () => {
  let grupo = criarContexto();
  grupo = iniciarSessao(grupo, { id: 'outra', nome: 'Outra', inicioEm: INICIO });
  grupo = registrarDespesa(grupo, dadosDespesa({ sessaoId: 'outra' }));
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', INICIO);
  grupo = registrarSaida(grupo, SESSAO_ID, 'p2', DEPOIS);
  grupo = registrarEntrada(grupo, SESSAO_ID, 'p2', DEPOIS);
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'segunda' }));
  assert.deepEqual(restaurarGrupo(JSON.parse(JSON.stringify(grupo))), grupo);
});
