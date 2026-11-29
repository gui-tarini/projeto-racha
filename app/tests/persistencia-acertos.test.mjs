import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { calcularSaldosPendentes, consultarOperacoesAcerto } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { calcularResumoFinanceiro } from '../src/domain/financeiro.ts';
import { renomearGrupo } from '../src/domain/grupos.ts';
import { GestorGrupos } from '../src/features/gestor-grupos.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

function divida(valorCentavos = 3333, quantidade = 2, grupoId = 'teste') {
  return registrarDespesa(criarContexto(quantidade, grupoId), dadosDespesa({ valorCentavos, consumidoresIds: ['p2'] }));
}

function declaracao(valorCentavos = 2000, dados = {}) {
  return {
    id: 'declaracao', operacaoId: 'pagamento', tipo: 'pagamento_declarado', autorId: 'p2',
    ocorridoEm: '2032-06-15T20:00:00Z', deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos, ...dados,
  };
}

function decisao(tipo = 'pagamento_confirmado', dados = {}) {
  return { id: 'decisao', operacaoId: 'pagamento', tipo, autorId: 'p1', ocorridoEm: '2032-06-15T20:10:00Z', ...dados };
}

function recebimento(valorCentavos = 3000, dados = {}) {
  return declaracao(valorCentavos, { tipo: 'recebimento_registrado', id: 'recebido', operacaoId: 'direto',
    autorId: 'p1', ocorridoEm: '2032-06-15T21:00:00Z', ...dados });
}

const registrar = (repo, registro, dados) => repo.registrarAcerto(registro.grupo.id, dados, registro.versao);
const pendentes = (registro) => calcularSaldosPendentes(registro.grupo, registro.historico).map((s) => s.saldoPendenteCentavos);
const operacoes = (registro) => consultarOperacoesAcerto(registro.grupo, registro.historico);

async function preparar(t, grupo = divida()) {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  return { banco, repo, registro: await repo.salvar(grupo, null) };
}

async function bancoAntigo(banco, grupos) {
  await banco.execAsync(`CREATE TABLE grupos (
    id TEXT PRIMARY KEY NOT NULL, versao INTEGER NOT NULL CHECK (versao > 0),
    conteudo TEXT NOT NULL CHECK (json_valid(conteudo))
  ); PRAGMA user_version = 1;`);
  for (const [id, conteudo] of grupos) {
    await banco.runAsync('INSERT INTO grupos (id, versao, conteudo) VALUES (?, ?, ?)', [id, 7, JSON.stringify(conteudo)]);
  }
}

test('banco vazio inicializa v2 e reabrir o repositório não reinicializa o histórico', async (t) => {
  const { banco, repo, registro } = await preparar(t);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 2);
  assert.deepEqual(registro.historico, { grupoId: registro.grupo.id, versao: 0, eventos: [] });
  const declarado = await registrar(repo, registro, declaracao());
  const reaberto = await criarRepositorioGrupos(banco);
  assert.deepEqual((await reaberto.listar())[0], declarado);
});

test('migração v1 preserva JSON financeiro, parcelas, ordem e versões de múltiplos grupos antigos', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const grupos = [divida(3333, 2, 'primeiro'), divida(5001, 2, 'segundo')].map((g) => JSON.parse(JSON.stringify(g)));
  delete grupos[0].despesas[0].cotas; // Campo ausente em bancos anteriores às cotas.
  await bancoAntigo(banco, grupos.map((g) => [g.id, g]));
  const repo = await criarRepositorioGrupos(banco);
  const linhas = await banco.getAllAsync('SELECT id, versao, conteudo FROM grupos ORDER BY rowid');
  assert.deepEqual(linhas.map((l) => l.id), ['primeiro', 'segundo']);
  for (let i = 0; i < grupos.length; i++) {
    assert.deepEqual(JSON.parse(linhas[i].conteudo).grupo, grupos[i]);
    assert.equal(linhas[i].versao, 7);
    const recuperado = (await repo.listar())[i];
    assert.equal(recuperado.historico.eventos.length, 0);
    assert.deepEqual(calcularResumoFinanceiro(recuperado.grupo), calcularResumoFinanceiro(grupos[i]));
  }
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 2);
});

test('corrupção em um grupo antigo desfaz toda a migração, sem converter ou excluir os anteriores', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  await bancoAntigo(banco, [['teste', divida()], ['invalido', {}]]);
  const antes = await banco.getAllAsync('SELECT * FROM grupos ORDER BY rowid');
  await assert.rejects(criarRepositorioGrupos(banco));
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos ORDER BY rowid'), antes);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 1);
});

test('versão negativa do esquema preserva registros e metadados para recuperação', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  await bancoAntigo(banco, [['teste', divida()]]);
  await banco.execAsync('PRAGMA user_version = -1');
  const antes = await banco.getAllAsync('SELECT * FROM grupos');
  await assert.rejects(criarRepositorioGrupos(banco), /versão/i);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), antes);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, -1);
});

test('falha após escrita da migração faz rollback e permite repetir sem limpar o banco', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  await bancoAntigo(banco, [['teste', divida()]]);
  const antes = await banco.getAllAsync('SELECT * FROM grupos');
  const executar = banco.runAsync;
  banco.runAsync = async (...args) => { await executar(...args); throw new Error('Falha após conversão'); };
  await assert.rejects(criarRepositorioGrupos(banco), /Falha após conversão/);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), antes);
  assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 1);
  banco.runAsync = executar;
  assert.equal((await (await criarRepositorioGrupos(banco)).listar())[0].historico.versao, 0);
});

for (const [nome, valor, tipo, autorId, estado, saldo] of [
  ['declarado', 2000, null, null, 'declarado', 3333],
  ['parcial confirmado', 2000, 'pagamento_confirmado', 'p1', 'confirmado', 1333],
  ['integral confirmado', 3333, 'pagamento_confirmado', 'p1', 'confirmado', 0],
  ['recusado', 2000, 'pagamento_recusado', 'p1', 'recusado', 3333],
  ['cancelado', 2000, 'pagamento_cancelado', 'p2', 'cancelado', 3333],
]) {
  test(`pagamento ${nome} é recuperado do SQLite com o saldo correto`, async (t) => {
    let { banco, repo, registro } = await preparar(t);
    const despesasAntes = JSON.stringify(registro.grupo.despesas);
    registro = await registrar(repo, registro, declaracao(valor));
    if (tipo) registro = await registrar(repo, registro, decisao(tipo, { autorId }));
    const [recuperado] = await (await criarRepositorioGrupos(banco)).listar();
    assert.equal(operacoes(recuperado)[0].estado, estado);
    assert.deepEqual(pendentes(recuperado), [saldo, -saldo].map((n) => n === 0 ? 0 : n));
    assert.equal(JSON.stringify(recuperado.grupo.despesas), despesasAntes);
    assert.equal(recuperado.historico.eventos.length, tipo ? 2 : 1);
    assert.ok(Object.isFrozen(recuperado.historico.eventos[0].despesasIds));
  });
}

for (const [tipo, saldo] of [[null, 33], ['ajuste_recusado', 33], ['ajuste_aceito', 0]]) {
  test(`ajuste ${tipo ?? 'proposto'} preserva dinheiro e perdão separados no SQLite`, async (t) => {
    let { repo, registro } = await preparar(t);
    registro = await registrar(repo, registro, declaracao(3300));
    registro = await registrar(repo, registro, decisao());
    registro = await registrar(repo, registro, {
      ...declaracao(33), id: 'proposta', operacaoId: 'ajuste', tipo: 'ajuste_proposto',
      ocorridoEm: '2032-06-15T21:00:00Z', motivo: 'Diferença final',
    });
    if (tipo) registro = await registrar(repo, registro, decisao(tipo, {
      id: 'aceite-ou-recusa', operacaoId: 'ajuste', ocorridoEm: '2032-06-15T21:10:00Z',
    }));
    const [recuperado] = await repo.listar();
    assert.deepEqual(pendentes(recuperado), [saldo, -saldo].map((n) => n === 0 ? 0 : n));
    const credor = calcularSaldosPendentes(recuperado.grupo, recuperado.historico)[0];
    assert.equal(credor.pagamentosRecebidosCentavos, 3300);
    assert.equal(credor.perdaoConcedidoCentavos, tipo === 'ajuste_aceito' ? 33 : 0);
    assert.equal(credor.pagamentosRecebidosCentavos + credor.perdaoConcedidoCentavos + saldo, 3333);
  });
}

test('confirmação duplicada e IDs repetidos não gravam eventos nem reduzem saldo novamente', async (t) => {
  let { repo, registro } = await preparar(t);
  registro = await registrar(repo, registro, declaracao());
  registro = await registrar(repo, registro, decisao());
  const antes = (await repo.listar())[0];
  await assert.rejects(registrar(repo, registro, decisao()), /duplicado/);
  await assert.rejects(registrar(repo, registro, decisao('pagamento_confirmado', { id: 'outra' })), /decisão final/);
  await assert.rejects(registrar(repo, registro, declaracao(100, { id: 'nova', ocorridoEm: '2032-06-15T21:00:00Z' })), /duplicado/);
  assert.deepEqual((await repo.listar())[0], antes);
});

test('revisão compartilhada impede escritor desatualizado de perder pagamentos ou novas despesas', async (t) => {
  let { banco, repo, registro } = await preparar(t);
  const outro = await criarRepositorioGrupos(banco);
  const antiga = registro;
  registro = await registrar(repo, registro, declaracao());
  await assert.rejects(outro.salvar(renomearGrupo(antiga.grupo, 'Desatualizado'), antiga.versao), /outra operação/);
  await assert.rejects(registrar(outro, antiga, declaracao(100, { id: 'nova', operacaoId: 'nova' })), /outra operação/);
  registro = await repo.salvar(renomearGrupo(registro.grupo, 'Nome novo'), registro.versao);
  await assert.rejects(outro.registrarAcerto(registro.grupo.id, decisao(), registro.versao - 1), /outra operação/);
  assert.equal((await repo.listar())[0].grupo.nome, 'Nome novo');
  assert.equal((await repo.listar())[0].historico.eventos.length, 1);
});

test('falha após UPDATE faz rollback e o gestor não publica sucesso; repetir continua possível', async (t) => {
  const { banco, repo } = await preparar(t);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  await gestor.registrarAcerto('teste', declaracao());
  const estadoAntes = gestor.consultarAcertos('teste');
  const bancoAntes = await banco.getAllAsync('SELECT * FROM grupos');
  const executar = banco.runAsync;
  banco.runAsync = async (...args) => { await executar(...args); throw new Error('Disco indisponível'); };
  await assert.rejects(gestor.registrarAcerto('teste', decisao()), /Disco indisponível/);
  assert.deepEqual(gestor.consultarAcertos('teste'), estadoAntes);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), bancoAntes);
  banco.runAsync = executar;
  await gestor.registrarAcerto('teste', decisao());
  assert.equal(gestor.consultarAcertos('teste').saldosPendentes[0].saldoPendenteCentavos, 1333);
});

test('erro ao finalizar a transação também impede publicação do estado no gestor', async (t) => {
  const { banco, repo } = await preparar(t);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  const transacionar = banco.withTransactionAsync;
  banco.withTransactionAsync = (acao) => transacionar(async (tx) => { await acao(tx); throw new Error('Commit falhou'); });
  await assert.rejects(gestor.registrarAcerto('teste', declaracao()), /Commit falhou/);
  assert.equal(gestor.consultarAcertos('teste').operacoes.length, 0);
  assert.equal((await repo.listar())[0].historico.eventos.length, 0);
  banco.withTransactionAsync = transacionar;
});

test('confirmar e recusar concorrentemente deixa um único evento terminal persistido', async (t) => {
  const { repo } = await preparar(t, divida(5000));
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  await gestor.registrarAcerto('teste', declaracao(3000));
  const resultados = await Promise.allSettled([
    gestor.registrarAcerto('teste', decisao()),
    gestor.registrarAcerto('teste', decisao('pagamento_recusado', { id: 'recusa' })),
  ]);
  assert.deepEqual(resultados.map((r) => r.status), ['fulfilled', 'rejected']);
  assert.match(resultados[1].reason.message, /decisão final/);
  const persistido = await repo.consultar('teste');
  assert.deepEqual(persistido.historico.eventos.map((evento) => evento.tipo), ['pagamento_declarado', 'pagamento_confirmado']);
  assert.deepEqual(pendentes(persistido), [2000, -2000]);
});

test('escrita incerta em um grupo permite outros grupos e pagamentos e despesas distintos', async (t) => {
  const { banco, repo } = await preparar(t, divida(5000));
  await repo.salvar(divida(5000, 2, 'outro'), null);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  const transacionar = banco.withTransactionAsync;
  const consultar = banco.getAllAsync;
  banco.withTransactionAsync = async (acao) => {
    banco.withTransactionAsync = transacionar;
    await transacionar(acao);
    banco.getAllAsync = (sql, params) => {
      if (params?.[0] === 'teste') throw new Error('Leitura do grupo indisponível');
      return consultar(sql, params);
    };
    throw new Error('Resposta do commit perdida');
  };
  await assert.rejects(gestor.registrarAcerto('teste', recebimento(1000)), /Não foi possível conferir/);
  await gestor.registrarAcerto('outro', recebimento(1000));
  await assert.rejects(gestor.registrarAcerto('teste', recebimento(1000, { id: 'outro', operacaoId: 'outro' })), /Não foi possível conferir/);
  banco.getAllAsync = consultar;
  await gestor.carregar();
  await gestor.registrarAcerto('teste', recebimento(1000));
  await gestor.registrarAcerto('teste', recebimento(1000, { id: 'seguinte', operacaoId: 'seguinte' }));
  for (const id of ['nova1', 'nova2']) {
    await gestor.registrarDespesa('teste', dadosDespesa({ id, valorCentavos: 125, consumidoresIds: ['p2'], cotas: [1] }));
  }
  const persistido = await repo.consultar('teste');
  assert.deepEqual(pendentes(persistido), [3250, -3250]);
  assert.equal(persistido.grupo.despesas.length, 3);
  assert.equal(persistido.historico.eventos.length, 2);
  assert.deepEqual(pendentes(await repo.consultar('outro')), [4000, -4000]);
});

test('nova despesa após pagamento preserva os eventos, recalcula pendência e impede reescrita do passado', async (t) => {
  let { repo, registro } = await preparar(t);
  registro = await registrar(repo, registro, declaracao());
  registro = await registrar(repo, registro, decisao());
  const historicoAntes = registro.historico;
  const nova = registrarDespesa(registro.grupo, dadosDespesa({
    id: 'nova', valorCentavos: 500, consumidoresIds: ['p2'], ocorridaEm: '2032-06-15T21:00:00Z',
  }));
  registro = await repo.salvar(nova, registro.versao);
  assert.deepEqual(registro.historico, historicoAntes);
  assert.deepEqual(pendentes(registro), [1833, -1833]);
  const [original] = registro.grupo.despesas;
  const alterada = { ...original, valorCentavos: 4000, parcelas: [{ participanteId: 'p2', valorCentavos: 4000 }] };
  for (const despesas of [[alterada, registro.grupo.despesas[1]], [...registro.grupo.despesas].reverse(), []]) {
    await assert.rejects(repo.salvar({ ...registro.grupo, despesas }, registro.versao), /histórico de acertos/);
  }
  assert.deepEqual((await repo.listar())[0], registro);
});

test('dois participantes declaram operações distintas na fila; somente confirmações alteram os saldos', async (t) => {
  let grupo = divida(3000, 3);
  grupo = registrarDespesa(grupo, dadosDespesa({ id: 'outra', consumidoresIds: ['p3'], valorCentavos: 2000 }));
  const { repo } = await preparar(t, grupo);
  const gestor = new GestorGrupos(repo);
  await gestor.carregar();
  await Promise.all([
    gestor.registrarAcerto(grupo.id, declaracao(1000)),
    gestor.registrarAcerto(grupo.id, declaracao(500, { id: 'd3', operacaoId: 'p3', deParticipanteId: 'p3', autorId: 'p3' })),
  ]);
  assert.equal(gestor.consultarAcertos(grupo.id).operacoes.length, 2);
  await Promise.all([
    gestor.registrarAcerto(grupo.id, decisao()),
    gestor.registrarAcerto(grupo.id, decisao('pagamento_confirmado', { id: 'c3', operacaoId: 'p3' })),
  ]);
  const saldos = gestor.consultarAcertos(grupo.id).saldosPendentes.map((s) => s.saldoPendenteCentavos);
  assert.deepEqual(saldos, [3500, -2000, -1500]);
  assert.equal(saldos.reduce((soma, n) => soma + n, 0), 0);
  const reiniciado = new GestorGrupos(repo);
  await reiniciado.carregar();
  assert.deepEqual(reiniciado.consultarAcertos(grupo.id), gestor.consultarAcertos(grupo.id));
});

test('limites monetários, autorização e versão inválida são rejeitados antes de gravar', async (t) => {
  const { repo, registro } = await preparar(t);
  for (const valor of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 3334, '2000']) {
    await assert.rejects(registrar(repo, registro, declaracao(valor)));
  }
  for (const versao of [null, 0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
    await assert.rejects(repo.registrarAcerto('teste', declaracao(), versao));
  }
  await assert.rejects(registrar(repo, registro, declaracao(100, { autorId: 'p1' })), /devedor/);
  await assert.rejects(repo.registrarAcerto('inexistente', declaracao(), 1), /não existe/);
  assert.deepEqual((await repo.listar())[0], registro);
});

test('histórico recuperado com eventos adulterados é rejeitado sem descartar nem corrigir o banco', async (t) => {
  let { banco, repo, registro } = await preparar(t);
  registro = await registrar(repo, registro, declaracao());
  registro = await registrar(repo, registro, decisao());
  const [linha] = await banco.getAllAsync('SELECT * FROM grupos');
  for (const adulterar of [
    (h) => { h.eventos[0].valorCentavos = -1; },
    (h) => { h.eventos[0].valorCentavos = 0; },
    (h) => { h.eventos[0].valorCentavos = 1.5; },
    (h) => { h.eventos[0].valorCentavos = Number.MAX_SAFE_INTEGER + 1; },
    (h) => { h.eventos[0].deParticipanteId = 'inexistente'; },
    (h) => { h.eventos[1].autorId = 'p2'; },
    (h) => { h.eventos[1].versao = 1; },
    (h) => { h.eventos[1].id = h.eventos[0].id; },
    (h) => { h.eventos[0].despesasIds = ['inexistente']; },
    (h) => { h.eventos[0].grupoId = 'outro'; },
  ]) {
    const dado = JSON.parse(linha.conteudo);
    adulterar(dado.historico);
    const conteudo = JSON.stringify(dado);
    await banco.runAsync('UPDATE grupos SET conteudo = ? WHERE id = ?', [conteudo, linha.id]);
    await assert.rejects(repo.listar());
    assert.equal((await banco.getAllAsync('SELECT conteudo FROM grupos'))[0].conteudo, conteudo);
  }
});

test('formato antigo, histórico ausente e grupo divergente não sobrescrevem o agregado; exclusão vinculada é bloqueada', async (t) => {
  let { banco, repo, registro } = await preparar(t);
  registro = await registrar(repo, registro, declaracao());
  const antes = await banco.getAllAsync('SELECT * FROM grupos');
  for (const conteudo of [
    JSON.stringify(registro.grupo),
    JSON.stringify({ formato: 2, grupo: registro.grupo }),
    JSON.stringify({ formato: 2, grupo: registro.grupo, historico: { ...registro.historico, grupoId: 'outro' } }),
  ]) {
    await assert.rejects(banco.runAsync('UPDATE grupos SET conteudo = ? WHERE id = ?', [conteudo, registro.grupo.id]), /incompatível/);
  }
  await assert.rejects(banco.runAsync('DELETE FROM grupos WHERE id = ?', [registro.grupo.id]), /excluir grupo/);
  assert.deepEqual(await banco.getAllAsync('SELECT * FROM grupos'), antes);
});

test('grupos diferentes mantêm históricos e versões independentes', async (t) => {
  let { repo, registro } = await preparar(t);
  const outro = await repo.salvar(divida(1000, 2, 'outro'), null);
  registro = await registrar(repo, registro, declaracao());
  assert.deepEqual((await repo.listar())[1], outro);
  assert.equal(registro.historico.grupoId, 'teste');
  assert.equal(outro.historico.eventos.length, 0);
});

test('migração e escritas usam exclusivamente a conexão fornecida pela transação', async (t) => {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const adaptador = {
    getAllAsync: (...args) => banco.getAllAsync(...args),
    execAsync: () => { throw new Error('Escrita fora da transação'); },
    runAsync: () => { throw new Error('Escrita fora da transação'); },
    withTransactionAsync: (acao) => banco.withTransactionAsync(() => acao(banco)),
  };
  const repo = await criarRepositorioGrupos(adaptador);
  let registro = await repo.salvar(divida(), null);
  registro = await registrar(repo, registro, declaracao());
  assert.equal((await repo.listar())[0].historico.versao, 1);
});

test('fechar e reabrir o arquivo recupera grupo, eventos e estados sem reaplicar confirmações', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'racha-acertos-'));
  const caminho = join(pasta, 'teste.db');
  let banco = abrirBancoNode(caminho);
  try {
    const repo = await criarRepositorioGrupos(banco);
    let registro = await repo.salvar(divida(), null);
    registro = await registrar(repo, registro, declaracao(3300));
    registro = await registrar(repo, registro, decisao());
    registro = await registrar(repo, registro, {
      ...declaracao(33), id: 'proposta', operacaoId: 'ajuste', tipo: 'ajuste_proposto',
      ocorridoEm: '2032-06-15T21:00:00Z', motivo: 'Diferença final',
    });
    registro = await registrar(repo, registro, decisao('ajuste_aceito', {
      id: 'aceite', operacaoId: 'ajuste', ocorridoEm: '2032-06-15T21:10:00Z',
    }));
    banco.nativo.close();
    banco = abrirBancoNode(caminho);
    const reiniciado = new GestorGrupos(await criarRepositorioGrupos(banco));
    await reiniciado.carregar();
    const estado = reiniciado.consultarAcertos('teste');
    assert.deepEqual(reiniciado.listar()[0], registro.grupo);
    assert.deepEqual(estado.historico, registro.historico);
    assert.deepEqual(estado.operacoes.map((o) => o.estado), ['confirmado', 'aceito']);
    assert.ok(estado.saldosPendentes.every((s) => s.saldoPendenteCentavos === 0));
    await reiniciado.carregar();
    assert.deepEqual(reiniciado.consultarAcertos('teste'), estado);
  } finally {
    banco.nativo.close();
    unlinkSync(caminho);
    rmdirSync(pasta);
  }
});

test('recebimento direto respeita autoria, centavos, IDs e estado final no SQLite', async (t) => {
  let { repo, registro } = await preparar(t, divida(5000, 3));
  for (const [dados, erro] of [
    [recebimento(3000, { autorId: 'p2' }), /Somente o credor/],
    [recebimento(3000, { autorId: 'p3' }), /Somente o credor/],
    [recebimento(0), /inteiro seguro positivo/],
    [recebimento(-1), /inteiro seguro positivo/],
    [recebimento(1.5), /inteiro seguro positivo/],
    [recebimento(5001), /supera o saldo transferível/],
  ]) await assert.rejects(registrar(repo, registro, dados), erro);
  assert.deepEqual((await repo.listar())[0], registro);
  registro = await registrar(repo, registro, recebimento());
  assert.deepEqual(pendentes(registro), [2000, -2000, 0]);
  await assert.rejects(registrar(repo, registro, recebimento()), /evento duplicado/);
  await assert.rejects(registrar(repo, registro, recebimento(1000, { id: 'novo' })), /operação duplicado/);
  await assert.rejects(registrar(repo, registro, decisao('pagamento_confirmado', {
    operacaoId: 'direto', ocorridoEm: '2032-06-15T21:10:00Z',
  })), /decisão final/);
  assert.deepEqual((await repo.listar())[0], registro);
});

test('declaração pendente bloqueia recebimento do mesmo par por qualquer valor e valores iguais continuam possíveis depois de decidir', async (t) => {
  let { repo, registro } = await preparar(t, divida(9000));
  registro = await registrar(repo, registro, declaracao(3000));
  for (const valor of [3000, 2999]) {
    await assert.rejects(registrar(repo, registro, recebimento(valor)), /Confirme ou recuse a declaração/);
  }
  assert.deepEqual((await repo.listar())[0], registro);
  registro = await registrar(repo, registro, decisao());
  registro = await registrar(repo, registro, recebimento());
  assert.deepEqual(pendentes(registro), [3000, -3000]);
  assert.deepEqual(operacoes(registro).map((operacao) => operacao.estado), ['confirmado', 'confirmado']);
});

test('recebimento direto em banco v2 antigo preserva eventos e continua efetivo depois de reabrir o arquivo', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'racha-recebimentos-'));
  const caminho = join(pasta, 'teste.db');
  let banco = abrirBancoNode(caminho);
  try {
    let repo = await criarRepositorioGrupos(banco);
    let registro = await repo.salvar(divida(5000), null);
    registro = await registrar(repo, registro, declaracao(1000));
    registro = await registrar(repo, registro, decisao());
    const eventosAntigos = registro.historico.eventos;
    const despesas = registro.grupo.despesas;
    banco.nativo.close();
    banco = abrirBancoNode(caminho);
    repo = await criarRepositorioGrupos(banco);
    [registro] = await repo.listar();
    assert.deepEqual(registro.historico.eventos, eventosAntigos);
    registro = await registrar(repo, registro, recebimento());
    banco.nativo.close();
    banco = abrirBancoNode(caminho);
    const [recuperado] = await (await criarRepositorioGrupos(banco)).listar();
    assert.equal((await banco.getAllAsync('PRAGMA user_version'))[0].user_version, 2);
    assert.deepEqual(recuperado, registro);
    assert.deepEqual(recuperado.grupo.despesas, despesas);
    assert.deepEqual(recuperado.historico.eventos.slice(0, 2), eventosAntigos);
    assert.equal(recuperado.historico.eventos[2].autorId, 'p1');
    assert.deepEqual(pendentes(recuperado), [1000, -1000]);
  } finally {
    banco.nativo.close();
    unlinkSync(caminho);
    rmdirSync(pasta);
  }
});

test('rollback de recebimento direto mantém saldo e revisão anteriores', async (t) => {
  const { banco, repo, registro } = await preparar(t, divida(5000));
  const executar = banco.runAsync;
  banco.runAsync = async (...args) => { await executar(...args); throw new Error('Falha após UPDATE'); };
  await assert.rejects(registrar(repo, registro, recebimento()), /Falha após UPDATE/);
  const [recuperado] = await repo.listar();
  assert.deepEqual(recuperado, registro);
  assert.deepEqual(pendentes(recuperado), [5000, -5000]);
  banco.runAsync = executar;
  assert.deepEqual(pendentes(await registrar(repo, registro, recebimento())), [2000, -2000]);
});

test('duas conexões SQLite rejeitam revisão antiga e recuperam a atualização após recarregar', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'racha-concorrencia-'));
  const caminho = join(pasta, 'teste.db');
  const primeiro = abrirBancoNode(caminho);
  let segundo;
  try {
    const repoA = await criarRepositorioGrupos(primeiro);
    let registro = await repoA.salvar(divida(), null);
    segundo = abrirBancoNode(caminho);
    const repoB = await criarRepositorioGrupos(segundo);
    const antiga = (await repoB.listar())[0];
    registro = await registrar(repoA, registro, declaracao());
    await assert.rejects(registrar(repoB, antiga, declaracao(500, { id: 'outro-evento', operacaoId: 'outra' })), /outra operação/);
    const atual = (await repoB.listar())[0];
    const atualizado = await registrar(repoB, atual, decisao());
    assert.deepEqual((await repoA.listar())[0], atualizado);
    assert.deepEqual(pendentes(atualizado), [1333, -1333]);
  } finally {
    segundo?.nativo.close();
    primeiro.nativo.close();
    unlinkSync(caminho);
    rmdirSync(pasta);
  }
});
