import assert from 'node:assert/strict';
import test from 'node:test';

import { criarRepositorioGrupos } from '../src/data/repositorio-grupos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { cadastrarParticipante, criarGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao, iniciarSessao } from '../src/domain/sessoes.ts';
import { ROTULOS_EVENTOS } from '../src/features/acertos-apresentacao.ts';
import { GestorGrupos } from '../src/features/gestor-grupos.ts';
import { escolher, escolhasDaIdentidade, gravarIdentidade, lerIdentidade } from '../src/features/quem-sou.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';
import { abrirBancoNode } from './fixtures/sqlite-node.mjs';

const RESUMO = 'app/(abas)/grupos/[grupoId]/resumo.tsx';

async function cenario(t, { valor = 3333, identidade = 'p2', grupos: outros = [], grupo: base } = {}) {
  const banco = abrirBancoNode();
  t.after(() => banco.nativo.close());
  const repo = await criarRepositorioGrupos(banco);
  const grupo = base ?? registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos: valor, consumidoresIds: ['p2'] }));
  await repo.salvar(grupo, null);
  for (const outro of outros) await repo.salvar(outro, null);
  let gestor = new GestorGrupos(repo);
  await gestor.carregar();
  let preferencia = lerIdentidade(JSON.stringify(identidade ? { teste: identidade } : {}));
  let salvando = false;
  let falhar = false;
  const ids = [];
  const chamadas = [];
  const parametros = { grupoId: 'teste', sessaoId: 'encontro' };
  const ui = componentes({
    parametros,
    criarId: () => {
      const id = `teste-ui-${ids.length + 1}`;
      ids.push(id);
      return id;
    },
    grupos: () => ({
      grupos: gestor.listar(), historicos: gestor.listarHistoricos(), carregando: false, erro: null, salvando,
      consultarAcertos: (id) => gestor.consultarAcertos(id),
      atualizar: (id, alterar) => gestor.atualizar(id, alterar),
      registrarDespesa: (id, dados) => gestor.registrarDespesa(id, dados),
      registrarAcerto: async (id, dados) => {
        chamadas.push(dados);
        if (falhar) throw new Error('Falha de escrita simulada');
        salvando = true;
        try { return await gestor.registrarAcerto(id, dados); } finally { salvando = false; }
      },
    }),
    quemSou: () => ({
      escolhas: escolhasDaIdentidade(gestor.listar(), preferencia), nome: preferencia.nome, carregando: false, erro: null,
      selecionar: (nome) => { preferencia = lerIdentidade(gravarIdentidade(nome)); },
    }),
  });
  const renderizar = () => ui.renderizar();
  async function apertar(rotulo) {
    ui.botao(rotulo).props.onPress();
    await new Promise(setImmediate);
    renderizar();
  }
  async function declarar(texto = '20,00') {
    await apertar('Já paguei');
    ui.campo().props.onChangeText(texto);
    renderizar();
    await apertar('Revisar pagamento');
    await apertar('Confirmar declaração');
  }
  return {
    ui, parametros, chamadas, banco, ids, repo, apertar, declarar,
    estado: () => gestor.consultarAcertos(parametros.grupoId),
    identidade: (id, grupoId = 'teste') => {
      preferencia = { nome: null, escolhasAntigas: escolher(escolhasDaIdentidade(gestor.listar(), preferencia), grupoId, id) };
      renderizar();
    },
    falhar: (valor) => { falhar = valor; },
    reiniciar: async () => { gestor = new GestorGrupos(await criarRepositorioGrupos(banco)); await gestor.carregar(); renderizar(); },
    despesa: async (dados) => { await gestor.atualizar('teste', (g) => registrarDespesa(g, dadosDespesa(dados))); renderizar(); },
    encerrar: async () => { await gestor.atualizar('teste', (g) => encerrarSessao(g, 'encontro', '2032-06-15T20:00:00Z')); renderizar(); },
  };
}

test('seleção no Início vale nas abas e nas ações de acerto de grupos com IDs locais distintos', async (t) => {
  let outro = criarGrupo({ id: 'outro', nome: 'Outro grupo' });
  outro = cadastrarParticipante(outro, { id: 'outra-pessoa-1', nome: 'Pessoa 1' });
  outro = cadastrarParticipante(outro, { id: 'outra-pessoa-2', nome: 'Pessoa 2' });
  outro = iniciarSessao(outro, { id: 'encontro', nome: 'Segundo encontro', inicioEm: '2032-06-15T18:00:00Z' });
  outro = registrarDespesa(outro, dadosDespesa({ valorCentavos: 4200, pagadorId: 'outra-pessoa-2', consumidoresIds: ['outra-pessoa-1'] }));
  const c = await cenario(t, { identidade: null, grupos: [outro] });
  c.ui.abrir('app/(abas)/index.tsx');
  const seletor = c.ui.todos().find((no) => no.props.accessibilityState?.expanded === false && c.ui.texto(no).includes('Quem é você?'));
  assert.ok(seletor);
  seletor.props.onPress();
  c.ui.renderizar();
  assert.equal(c.ui.todos().filter((no) => no.props.accessibilityRole === 'radio' && no.props.accessibilityLabel === 'Pessoa 1').length, 1);
  await c.apertar('Pessoa 1');
  assert.equal(c.ui.botao('Pessoa 1').props.accessibilityState.checked, true);
  for (const aba of ['index.tsx', 'grupos/index.tsx']) {
    c.ui.abrir(`app/(abas)/${aba}`);
    const rotulos = c.ui.todos().map((no) => no.props.accessibilityLabel ?? '');
    assert.ok(rotulos.some((rotulo) => /Encontro de teste,.*R\$ 33,33 a receber/.test(rotulo)));
    assert.ok(rotulos.some((rotulo) => /Outro grupo,.*R\$ 42,00 a pagar/.test(rotulo)));
  }
  c.ui.abrir('app/(abas)/acertos.tsx');
  assert.ok(c.ui.botao('Você é: Pessoa 1'));
  assert.match(c.ui.texto(), /33,33.*te devem/);
  assert.match(c.ui.texto(), /42,00.*você deve/);
  c.ui.abrir(RESUMO);
  assert.ok(c.ui.botao('Já recebi'));
  c.parametros.grupoId = 'outro';
  c.ui.renderizar();
  await c.declarar('20,00');
  assert.equal(c.chamadas[0].autorId, 'outra-pessoa-1');
});

test('saldo líquido mantém as duas dívidas quando entradas e saídas se equilibram', async (t) => {
  const outro = registrarDespesa(criarContexto(2, 'outro'), dadosDespesa({
    valorCentavos: 10000, pagadorId: 'p2', consumidoresIds: ['p1'],
  }));
  const c = await cenario(t, { valor: 10000, grupos: [outro] });
  c.ui.abrir('app/(abas)/acertos.tsx');
  assert.match(c.ui.texto(), /−\sR\$\s100,00/);
  assert.match(c.ui.texto(), /apenas os grupos em que seu nome está associado/);

  c.identidade('p2', 'outro');
  assert.match(c.ui.texto(), /100,00 você deve.*100,00 te devem.*Saldo líquido previsto R\$\s0,00/);
  assert.match(c.ui.texto(), /entradas e saídas previstas se equilibram/);
  assert.doesNotMatch(c.ui.texto(), /Acertado|Nada pendente|apenas os grupos em que seu nome está associado/i);
  assert.equal(c.ui.todos().filter((no) => no.props.accessibilityHint === 'Abre o acerto deste grupo').length, 2);

  c.identidade(null, 'teste');
  c.identidade(null, 'outro');
  assert.doesNotMatch(c.ui.texto(), /Saldo líquido previsto/);
  assert.ok(c.ui.botao('Escolher meu nome'));
});

test('valor previsto grande mantém BRL, sinal e ajuste de fonte', async (t) => {
  const c = await cenario(t, { valor: Number.MAX_SAFE_INTEGER, identidade: 'p1' });
  c.ui.abrir('app/(abas)/acertos.tsx');
  const valor = c.ui.todos().find((no) => no.props.accessibilityLabel === '+ R$ 90.071.992.547.409,91');
  assert.ok(valor);
  assert.equal(c.ui.texto(valor).replaceAll('\u00a0', ' '), '+ R$ 90.071.992.547.409,91');
  assert.equal(valor.props.adjustsFontSizeToFit, true);
  assert.ok(valor.props.maxFontSizeMultiplier > 1);
  assert.match(c.ui.texto(), /entrada líquida de R\$ 90.071.992.547.409,91/);
});

test('dois toques ao abrir pagamento não geram IDs redundantes', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  const abrir = c.ui.botao('Já paguei').props.onPress;
  abrir();
  abrir();
  c.ui.renderizar();
  assert.ok(c.ui.campo());
  assert.equal(c.ids.length, 2);
  assert.equal(c.chamadas.length, 0);
});

test('recebimento recuperado após commit com erro de resposta atualiza o saldo uma vez', async (t) => {
  const c = await cenario(t, { valor: 5000, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '3000');
  const transacionar = c.banco.withTransactionAsync;
  c.banco.withTransactionAsync = async (acao) => {
    await transacionar(acao);
    throw new Error('Resposta do commit perdida');
  };
  const salvar = c.ui.botao('Registrar recebimento manual').props.onPress;
  salvar();
  salvar();
  await new Promise(setImmediate);
  c.ui.renderizar();
  salvar();
  await new Promise(setImmediate);
  assert.equal((await c.repo.listar())[0].historico.eventos.length, 1);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 2000);
  assert.equal(c.ui.anuncios.filter((texto) => texto === 'Recebimento registrado pelo credor').length, 1);
  assert.equal(c.chamadas.length, 1);
});

test('retorno à tela confere commit sem resposta antes de aceitar outra operação', async (t) => {
  const c = await cenario(t, { valor: 5000, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '1000');
  const transacionar = c.banco.withTransactionAsync;
  const consultar = c.banco.getAllAsync;
  let leiturasFalham = false;
  c.banco.getAllAsync = (...args) => {
    if (leiturasFalham) throw new Error('Resposta da leitura perdida');
    return consultar(...args);
  };
  c.banco.withTransactionAsync = async (acao) => {
    await transacionar(acao);
    leiturasFalham = true;
    throw new Error('Resposta do commit perdida');
  };
  await c.apertar('Registrar recebimento manual');
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 5000);
  assert.match(c.ui.texto(), /Não foi possível conferir a gravação/);
  await c.apertar('Registrar recebimento manual');
  assert.equal(c.chamadas[0].id, c.chamadas[1].id);
  assert.equal(c.ui.anuncios.filter((texto) => texto === 'Recebimento registrado pelo credor').length, 0);
  c.ui.abrir('app/(abas)/index.tsx');
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '1000');
  leiturasFalham = false;
  c.banco.withTransactionAsync = transacionar;
  await c.apertar('Registrar recebimento manual');
  assert.match(c.ui.texto(), /lançamento anterior já foi salvo/);
  assert.equal((await c.repo.listar())[0].historico.eventos.length, 1);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 4000);
});

test('retry da mesma revisão recupera a escrita ambígua sem gravar novamente', async (t) => {
  const c = await cenario(t, { valor: 5000, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '3000');
  const transacionar = c.banco.withTransactionAsync;
  const consultar = c.banco.getAllAsync;
  c.banco.withTransactionAsync = async (acao) => {
    await transacionar(acao);
    c.banco.getAllAsync = async () => { throw new Error('Leitura indisponível'); };
    throw new Error('Resposta do commit perdida');
  };
  await c.apertar('Registrar recebimento manual');
  assert.match(c.ui.texto(), /Não foi possível conferir a gravação/);
  c.banco.getAllAsync = consultar;
  c.banco.withTransactionAsync = async () => { assert.fail('Um commit confirmado só precisa ser consultado'); };
  await c.apertar('Registrar recebimento manual');
  assert.deepEqual(c.chamadas[0], c.chamadas[1]);
  assert.equal((await c.repo.listar())[0].historico.eventos.length, 1);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 2000);
  assert.equal(c.ui.anuncios.filter((texto) => texto === 'Recebimento registrado pelo credor').length, 1);
});

test('despesa preserva seu ID após rollback e ignora acionamento do botão já concluído', async (t) => {
  const c = await cenario(t);
  c.ui.abrir('app/despesa.tsx');
  digitarRecebimento(c, '1250');
  await c.apertar('Pessoa 1');
  const lancar = c.ui.botao('Lançar R$ 12,50').props.onPress;
  const executar = c.banco.runAsync;
  let falhar = true;
  const escritas = [];
  c.banco.runAsync = async (sql, params) => {
    const resultado = await executar(sql, params);
    escritas.push(JSON.parse(params[1]).grupo.despesas.at(-1).id);
    if (falhar) throw new Error('Falha após escrita antes do commit');
    return resultado;
  };
  lancar();
  lancar();
  await new Promise(setImmediate);
  c.ui.renderizar();
  assert.equal(escritas.length, 1);
  assert.equal((await c.repo.listar())[0].grupo.despesas.length, 1);
  assert.match(c.ui.texto(), /Falha após escrita/);
  falhar = false;
  await c.apertar('Lançar R$ 12,50');
  assert.equal(escritas[0], escritas[1]);
  lancar();
  await new Promise(setImmediate);
  assert.equal(escritas.length, 2);
  assert.equal(c.ui.navegacoes.filter(([acao]) => acao === 'back').length, 1);
  assert.equal((await c.repo.listar())[0].grupo.despesas.length, 2);
});

test('despesa com resposta perdida recupera commit e volta uma vez', async (t) => {
  const c = await cenario(t);
  c.ui.abrir('app/despesa.tsx');
  digitarRecebimento(c, '1250');
  await c.apertar('Pessoa 1');
  const transacionar = c.banco.withTransactionAsync;
  c.banco.withTransactionAsync = async (acao) => {
    await transacionar(acao);
    throw new Error('Resposta do commit perdida');
  };
  const lancar = c.ui.botao('Lançar R$ 12,50').props.onPress;
  lancar();
  lancar();
  await new Promise(setImmediate);
  c.ui.renderizar();
  assert.equal(c.ui.navegacoes.filter(([acao]) => acao === 'back').length, 1);
  assert.equal((await c.repo.consultar('teste')).grupo.despesas.length, 2);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 3958);
});

for (const [acao, confirmar, tipo, identidade, saldo, ajuste, estadoFinal] of [
  ['Já recebi', 'Confirmar recebimento', 'pagamento_confirmado', 'p1', 3000, false, 'confirmado'],
  ['Recusar declaração', 'Confirmar recusa', 'pagamento_recusado', 'p1', 5000, false, 'recusado'],
  ['Cancelar declaração', 'Confirmar cancelamento', 'pagamento_cancelado', 'p2', 5000, false, 'cancelado'],
  ['Propor perdão de R$ 0,33', 'Confirmar proposta de perdão', 'ajuste_proposto', 'p2', 33, true, 'proposto'],
  ['Aceitar perdão', 'Confirmar perdão', 'ajuste_aceito', 'p1', 0, true, 'aceito'],
  ['Recusar perdão', 'Confirmar recusa', 'ajuste_recusado', 'p1', 33, true, 'recusado'],
]) {
  test(`${tipo} grava uma vez sob revisão duplicada, Promise pendente e callback antigo`, async (t) => {
    const c = await cenario(t, { valor: ajuste ? 33 : 5000 });
    c.ui.abrir(RESUMO);
    if (!ajuste) {
      await c.declarar();
    } else if (tipo !== 'ajuste_proposto') {
      await c.apertar('Propor perdão de R$ 0,33');
      await c.apertar('Confirmar proposta de perdão');
    }
    c.identidade(identidade);
    const ids = c.ids.length;
    const abrir = c.ui.botao(acao).props.onPress;
    abrir();
    abrir();
    if (tipo === 'pagamento_confirmado') {
      c.ui.botao('Recusar declaração').props.onPress();
    }
    c.ui.renderizar();
    assert.equal(c.ids.length - ids, tipo === 'ajuste_proposto' ? 2 : 1);
    const salvar = c.ui.botao(confirmar).props.onPress;
    const anterior = c.chamadas.length;
    const entradas = Promise.withResolvers();
    const libera = Promise.withResolvers();
    const transacionar = c.banco.withTransactionAsync;
    c.banco.withTransactionAsync = async (executar) => {
      entradas.resolve();
      await libera.promise;
      return transacionar(executar);
    };
    salvar();
    salvar();
    await entradas.promise;
    salvar();
    assert.equal(c.chamadas.length, anterior + 1);
    libera.resolve();
    await new Promise(setImmediate);
    c.ui.renderizar();
    salvar();
    await new Promise(setImmediate);
    assert.equal(c.chamadas.length, anterior + 1);
    const [persistido] = await c.repo.listar();
    assert.equal(persistido.historico.eventos.length, anterior + 1);
    assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, saldo);
    assert.equal(c.estado().operacoes[0].estado, estadoFinal);
    assert.equal(c.ui.anuncios.filter((texto) => texto === ROTULOS_EVENTOS[tipo]).length, 1);
  });
}

test('fluxo nas telas reais: declarar parcial, escolher recebedor, confirmar e atualizar Início/Grupos/Acertos', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  await c.apertar('Já paguei');
  c.ui.campo().props.onChangeText('20,00');
  c.ui.renderizar();
  await c.apertar('Revisar pagamento');
  assert.equal(c.chamadas.length, 0, 'revisar não grava');
  const confirmar = c.ui.botao('Confirmar declaração');
  confirmar.props.onPress();
  confirmar.props.onPress();
  await new Promise(setImmediate);
  c.ui.renderizar();
  assert.equal(c.chamadas.length, 1, 'toque duplo não duplica a declaração');
  assert.equal(c.estado().saldosPendentes[1].saldoPendenteCentavos, -3333);
  assert.match(c.ui.texto(), /Aguardando confirmação/);
  assert.equal(c.ui.todos().some((n) => n.props.accessibilityLabel === 'Já recebi'), false);

  c.ui.abrir('app/(abas)/acertos.tsx');
  assert.ok(c.ui.todos().some((no) => no.props.accessibilityLabel === '− R$ 33,33'));
  c.ui.abrir(RESUMO);
  await c.apertar('Trocar quem é você');
  assert.equal(c.ui.navegacoes.at(-1)[1], '/quem-sou');
  c.ui.abrir('app/quem-sou.tsx');
  await c.apertar('Pessoa 1');
  assert.equal(c.ui.botao('Pessoa 1').props.accessibilityState.checked, true);
  await c.apertar('Pronto');
  assert.equal(c.ui.navegacoes.at(-1)[0], 'back');
  c.ui.abrir(RESUMO);
  await c.apertar('Já recebi');
  assert.match(c.ui.texto(), /declara manualmente que recebeu/);
  assert.equal(c.estado().operacoes[0].estado, 'declarado');
  await c.apertar('Confirmar recebimento');
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 1333);
  assert.match(c.ui.texto(), /Parcialmente pago/);
  await c.apertar('Mandar no grupo');
  assert.match(c.ui.mensagens.at(-1), /R\$ 13,33/);
  assert.doesNotMatch(c.ui.mensagens.at(-1), /•.*R\$ 33,33/);
  await c.reiniciar();
  assert.equal(c.estado().operacoes[0].estado, 'confirmado');
  for (const tela of ['app/(abas)/index.tsx', 'app/(abas)/grupos/index.tsx', 'app/(abas)/acertos.tsx']) {
    c.ui.abrir(tela);
    assert.match(c.ui.texto(), /13,33/, tela);
    if (tela.endsWith('/acertos.tsx')) assert.ok(c.ui.todos().some((no) => no.props.accessibilityLabel === '+ R$ 13,33'));
    if (tela !== 'app/(abas)/index.tsx') assert.doesNotMatch(c.ui.texto(), /33,33/, tela);
    else assert.ok(c.ui.todos().some((n) => /^Encontro de teste,.*R\$ 13,33/.test(n.props.accessibilityLabel ?? '')),
      'o cartão do grupo mostra a pendência; a comanda aberta continua mostrando o gasto total original');
  }
});

for (const [nome, identidade, acao, confirmar, estado] of [
  ['recusa', 'p1', 'Recusar declaração', 'Confirmar recusa', 'recusado'],
  ['cancelamento', 'p2', 'Cancelar declaração', 'Confirmar cancelamento', 'cancelado'],
]) {
  test(`${nome} pela interface preserva o saldo e deixa a trilha consultável`, async (t) => {
    const c = await cenario(t);
    c.ui.abrir(RESUMO);
    await c.declarar();
    c.identidade(identidade);
    await c.apertar(acao);
    assert.equal(c.estado().operacoes[0].estado, 'declarado');
    await c.apertar(confirmar);
    assert.equal(c.estado().operacoes[0].estado, estado);
    assert.equal(c.estado().saldosPendentes[1].saldoPendenteCentavos, -3333);
    await c.reiniciar();
    const abrir = c.ui.todos().find((n) => n.props.accessibilityState?.expanded === false && c.ui.texto(n).includes('Histórico financeiro'));
    abrir.props.onPress();
    c.ui.renderizar();
    assert.match(c.ui.texto(), estado === 'recusado' ? /pagamento recusada/ : /pagamento cancelada/);
    assert.match(c.ui.texto(), /15\/06\/2032/);
    assert.match(c.ui.texto(), /20,00/);
    assert.match(c.ui.texto(), /informado por Pessoa/);
  });
}

test('quitação integral continua acessível pelo histórico da aba Acertos', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  await c.declarar('33,33');
  c.identidade('p1');
  await c.apertar('Já recebi');
  await c.apertar('Confirmar recebimento');
  assert.match(c.ui.texto(), /Quitado/);
  assert.match(c.ui.texto(), /Nenhum saldo pendente/);
  assert.ok(c.estado().saldosPendentes.every((s) => s.saldoPendenteCentavos === 0));
  c.ui.abrir('app/(abas)/acertos.tsx');
  assert.match(c.ui.texto(), /Saldo líquido previsto R\$\s0,00/);
  assert.match(c.ui.texto(), /Nada pendente com você/);
  const historico = c.ui.todos().find((n) => n.props.accessibilityHint === 'Abre as declarações e o histórico financeiro deste grupo');
  assert.ok(historico);
  historico.props.onPress();
  assert.equal(c.ui.navegacoes.at(-1)[1].pathname, '/grupos/[grupoId]/resumo');
  assert.equal(c.ui.navegacoes.at(-1)[1].params.grupoId, 'teste');
  assert.equal(c.ui.navegacoes.at(-1)[1].params.historico, '1');
});

test('saldo zerado com declaração aberta mantém a decisão visível na aba Acertos', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  await c.declarar();
  await c.despesa({ id: 'compensa', valorCentavos: 3333, consumidoresIds: ['p1'], pagadorId: 'p2' });
  c.identidade('p1');
  c.ui.abrir('app/(abas)/acertos.tsx');
  assert.doesNotMatch(c.ui.texto(), /ACERTADO|Nada pendente com você/);
  assert.match(c.ui.texto(), /saldo.*zerado/i);
  assert.match(c.ui.texto(), /aguardando confirmação ou aceite/i);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 0);
  assert.equal(c.estado().operacoes[0].estado, 'declarado');
});

test('saldo individual preserva o avatar e o +1 histórico da main ao expandir os detalhes', async (t) => {
  const grupo = registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos: 3333, consumidoresIds: ['p2'], cotas: [2] }));
  const c = await cenario(t, { grupo });
  c.ui.abrir(RESUMO);
  const pessoa = c.ui.todos().find((n) => n.props.accessibilityState?.expanded === false && c.ui.texto(n).includes('Pessoa 2'));
  assert.ok(pessoa);
  assert.match(c.ui.texto(pessoa), /\+\s*1/);
  pessoa.props.onPress();
  c.ui.renderizar();
  assert.match(c.ui.texto(), /consumiu R\$ 33,33/);
});

test('revisão do perdão exige nova escolha se o valor do residual mudar', async (t) => {
  const c = await cenario(t, { valor: 33 });
  c.ui.abrir(RESUMO);
  await c.apertar('Propor perdão de R$ 0,33');
  await c.despesa({ id: 'acrescimo', valorCentavos: 40, consumidoresIds: ['p2'] });
  assert.equal(c.ui.todos().some((n) => n.props.accessibilityLabel === 'Confirmar proposta de perdão'), false);
  await c.apertar('Propor perdão de R$ 0,73');
  assert.equal(c.estado().historico.eventos.length, 0);
  await c.apertar('Confirmar proposta de perdão');
  assert.equal(c.estado().operacoes[0].valorCentavos, 73);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 73);
});

for (const aceitar of [true, false]) {
  test(`proposta de perdão pela interface ${aceitar ? 'só quita com aceite do credor' : 'pode ser recusada sem reduzir a diferença'}`, async (t) => {
    const c = await cenario(t);
    c.ui.abrir(RESUMO);
    await c.declarar('33,00');
    c.identidade('p1');
    await c.apertar('Já recebi');
    await c.apertar('Confirmar recebimento');
    c.identidade('p2');
    await c.apertar('Propor perdão de R$ 0,33');
    assert.equal(c.estado().operacoes.length, 1, 'abrir revisão não propõe nem perdoa');
    assert.match(c.ui.texto(), /Pagamentos enviados confirmados: R\$ 33,00/);
    await c.apertar('Confirmar proposta de perdão');
    assert.equal(c.estado().saldosPendentes[1].saldoPendenteCentavos, -33);
    assert.equal(c.ui.todos().some((n) => n.props.accessibilityLabel === 'Aceitar perdão'), false, 'devedor não pode aceitar');
    c.identidade('p1');
    await c.apertar(aceitar ? 'Aceitar perdão' : 'Recusar perdão');
    assert.equal(c.estado().operacoes[1].estado, 'proposto');
    await c.apertar(aceitar ? 'Confirmar perdão' : 'Confirmar recusa');
    assert.equal(c.estado().operacoes[1].estado, aceitar ? 'aceito' : 'recusado');
    assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, aceitar ? 0 : 33);
    assert.equal(c.estado().saldosPendentes[0].pagamentosRecebidosCentavos, 3300);
    assert.equal(c.estado().saldosPendentes[0].perdaoConcedidoCentavos, aceitar ? 33 : 0);
    await c.reiniciar();
    assert.match(c.ui.texto(), aceitar ? /Quitado com ajuste/ : /Parcialmente pago/);
  });
}

test('falha de gravação mantém a revisão e os mesmos IDs para tentar novamente', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  c.falhar(true);
  await c.declarar('20,00');
  assert.match(c.ui.texto(), /Falha de escrita simulada/);
  assert.equal(c.estado().operacoes.length, 0);
  assert.ok(c.ui.botao('Confirmar declaração'));
  c.falhar(false);
  await c.apertar('Confirmar declaração');
  assert.equal(c.estado().operacoes.length, 1);
  assert.equal(c.chamadas[0].id, c.chamadas[1].id);
  assert.equal(c.chamadas[0].operacaoId, c.chamadas[1].operacaoId);
});

test('mudar grupo ou identidade descarta rascunho, reinicia modos e invalida callbacks antigos', async (t) => {
  const outro = registrarDespesa(criarContexto(2, 'outro'), dadosDespesa({ valorCentavos: 1000, consumidoresIds: ['p2'] }));
  const c = await cenario(t, { grupos: [outro] });
  c.ui.abrir(RESUMO);
  await c.apertar('Leve — valores arredondados');
  await c.apertar('Já paguei');
  await c.apertar('Revisar pagamento');
  const antigo = c.ui.botao('Confirmar declaração');
  c.parametros.grupoId = 'outro';
  c.identidade('p2', 'outro');
  assert.equal(c.ui.botao('Exato — com centavos').props.accessibilityState.selected, true);
  assert.equal(c.ui.campo(), undefined);
  antigo.props.onPress();
  await new Promise(setImmediate);
  c.ui.renderizar();
  assert.equal(c.chamadas.length, 0);
  assert.equal(c.estado().historico.grupoId, 'outro');
  await c.apertar('Já paguei');
  await c.apertar('Revisar pagamento');
  const outroAntigo = c.ui.botao('Confirmar declaração');
  c.identidade('p1', 'outro');
  outroAntigo.props.onPress();
  await new Promise(setImmediate);
  c.ui.renderizar();
  assert.equal(c.chamadas.length, 0);
  assert.equal(c.ui.campo(), undefined);
});

function grupoComReducao() {
  let grupo = criarContexto(4);
  for (const [id, valorCentavos, pagadorId, consumidor] of [
    ['a', 2033, 'p3', 'p1'], ['b', 1000, 'p3', 'p2'], ['c', 2033, 'p4', 'p2'],
  ]) grupo = registrarDespesa(grupo, dadosDespesa({ id, valorCentavos, pagadorId, consumidoresIds: [consumidor] }));
  return grupo;
}

test('interface compara plano atual/simplificado, alterna exato/leve e compartilha sem gravar', async (t) => {
  const c = await cenario(t, { grupo: grupoComReducao() });
  c.ui.abrir(RESUMO);
  const saldos = c.estado().saldosPendentes;
  assert.equal(c.ui.botao('Plano atual').props.accessibilityState.selected, true);
  assert.match(c.ui.texto(), /Economia de 1 transferência/);
  await c.apertar('Menos transferências');
  assert.equal(c.ui.botao('Menos transferências').props.accessibilityState.selected, true);
  assert.match(c.ui.texto(), /De 3 para 2 transferências/);
  await c.apertar('Leve — valores arredondados');
  assert.match(c.ui.texto(), /Faltariam/);
  assert.doesNotMatch(c.ui.texto(), /globalmente ótimo|otimalidade|heurístico/);
  await c.apertar('Mandar no grupo');
  assert.match(c.ui.mensagens.at(-1), /Plano simplificado: 2 transferências\. Plano atual: 3/);
  assert.match(c.ui.mensagens.at(-1), /Exato: R\$ 20,33/);
  assert.equal(c.estado().historico.eventos.length, 0);
  assert.deepEqual(c.estado().saldosPendentes, saldos);
  await c.apertar('Plano atual');
  assert.equal(c.ui.botao('Plano atual').props.accessibilityState.selected, true);
});

function temOtimizacao(ui) {
  return ui.todos().some((no) => no.props.accessibilityRole === 'tab' && ui.texto(no) === 'Menos transferências');
}

function teclaDoValor(c, rotulo) {
  const tecla = c.ui.todos().find((no) => no.props.accessibilityRole === 'keyboardkey' && no.props.accessibilityLabel === rotulo);
  assert.ok(tecla, `Tecla de valor encontrada: ${rotulo}`);
  return tecla.props;
}

function digitarRecebimento(c, digitos) {
  for (const digito of digitos) teclaDoValor(c, digito).onPress();
  c.ui.renderizar();
}

async function revisarRecebimento(c, digitos) {
  await c.apertar('Já recebi');
  assert.equal(c.ui.campo(), undefined);
  digitarRecebimento(c, digitos);
  await c.apertar('Revisar recebimento');
}

test('credor registra R$ 30 de R$ 50, as abas refletem R$ 20 e um segundo recebimento quita o saldo', async (t) => {
  const c = await cenario(t, { valor: 5000, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  assert.equal(temOtimizacao(c.ui), false);
  assert.doesNotMatch(c.ui.texto(), /mesma quantidade/);
  assert.throws(() => c.ui.botao('Já paguei'));
  await revisarRecebimento(c, '3000');
  assert.equal(c.chamadas.length, 0);
  assert.match(c.ui.texto(), /Pessoa 1 informa que recebeu R\$ 30,00 de Pessoa 2/);
  assert.match(c.ui.texto(), /passará de R\$ 50,00 para R\$ 20,00/);
  await c.apertar('Registrar recebimento manual');
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 2000);
  assert.match(c.ui.texto(), /Parcialmente pago/);
  await c.reiniciar();
  for (const tela of ['app/(abas)/index.tsx', 'app/(abas)/grupos/index.tsx', 'app/(abas)/acertos.tsx']) {
    c.ui.abrir(tela);
    assert.match(c.ui.texto(), /20,00/, tela);
  }
  c.parametros.historico = '1';
  c.ui.abrir(RESUMO);
  assert.match(c.ui.texto(), /Recebimento registrado pelo credor/);
  assert.match(c.ui.texto(), /informado por Pessoa 1/);
  await revisarRecebimento(c, '2000');
  await c.apertar('Registrar recebimento manual');
  assert.match(c.ui.texto(), /Quitado/);
  assert.equal(temOtimizacao(c.ui), false);
  assert.ok(c.estado().saldosPendentes.every((s) => s.saldoPendenteCentavos === 0));
  assert.deepEqual(c.chamadas.map(({ tipo, autorId }) => [tipo, autorId]), [
    ['recebimento_registrado', 'p1'], ['recebimento_registrado', 'p1'],
  ]);
  assert.equal(c.ui.anuncios.filter((texto) => texto === ROTULOS_EVENTOS.recebimento_registrado).length, 2);
  await c.despesa({ id: 'nova', valorCentavos: 500, consumidoresIds: ['p2'] });
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 500);
});

test('atalho do credor preenche o valor exato mesmo no modo Leve e exige revisão', async (t) => {
  const c = await cenario(t, { valor: 123450, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await c.apertar('Leve — valores arredondados');
  assert.match(c.ui.texto(), /1\.235,00/);
  await c.apertar('Já recebi');
  assert.match(c.ui.texto(), /Valor recebido R\$\s0,00/);
  await c.apertar('Usar valor exato de R$ 1.234,50');
  assert.match(c.ui.texto(), /Valor recebido R\$\s1\.234,50/);
  teclaDoValor(c, 'Apagar último dígito').onPress();
  c.ui.renderizar();
  assert.match(c.ui.texto(), /Valor recebido R\$\s123,45/);
  digitarRecebimento(c, '0');
  await c.apertar('Revisar recebimento');
  assert.match(c.ui.texto(), /recebeu R\$ 1\.234,50/);
  assert.equal(c.chamadas.length, 0);
  await c.apertar('Registrar recebimento manual');
  assert.equal(c.chamadas[0].valorCentavos, 123450);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 0);
});

test('credor decide a declaração de R$ 30 antes de poder registrar um recebimento separado', async (t) => {
  const c = await cenario(t, { valor: 5000 });
  c.ui.abrir(RESUMO);
  await c.declarar('30,00');
  c.identidade('p1');
  assert.ok(c.ui.texto().indexOf('Declarações e ajustes para conferir') < c.ui.texto().indexOf('Transferências'));
  assert.equal(c.ui.todos().filter((no) => no.props.accessibilityLabel === 'Já recebi').length, 1);
  assert.match(c.ui.texto(), /Confira a declaração acima/);
  await c.apertar('Já recebi');
  assert.equal(c.ui.campo(), undefined);
  await c.apertar('Confirmar recebimento');
  assert.deepEqual(c.chamadas.map((dados) => dados.tipo), ['pagamento_declarado', 'pagamento_confirmado']);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 2000);
  assert.ok(c.ui.botao('Já recebi'));
});

test('recebimento direto rejeita excesso e mantém a revisão se a gravação falhar', async (t) => {
  const c = await cenario(t, { valor: 5000, identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '5001');
  assert.match(c.ui.texto(), /Valor recebido R\$\s50,01/);
  assert.match(c.ui.texto(), /supera o saldo transferível/);
  assert.equal(c.chamadas.length, 0);
  teclaDoValor(c, 'Apagar último dígito').onLongPress();
  digitarRecebimento(c, '3000');
  await c.apertar('Revisar recebimento');
  c.falhar(true);
  await c.apertar('Registrar recebimento manual');
  assert.match(c.ui.texto(), /Falha de escrita simulada/);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 5000);
  assert.equal(c.estado().historico.eventos.length, 0);
  c.falhar(false);
  await c.apertar('Registrar recebimento manual');
  assert.equal(c.chamadas[0].id, c.chamadas[1].id);
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 2000);
});

test('trocar identidade invalida a revisão do credor e libera somente a ação de devedor', async (t) => {
  const c = await cenario(t, { identidade: 'p1' });
  c.ui.abrir(RESUMO);
  await revisarRecebimento(c, '2000');
  const confirmar = c.ui.botao('Registrar recebimento manual');
  c.identidade('p2');
  assert.ok(c.ui.botao('Já paguei'));
  assert.throws(() => c.ui.botao('Já recebi'));
  confirmar.props.onPress();
  await new Promise(setImmediate);
  assert.equal(c.chamadas.length, 0);
});

test('pagamento que elimina a economia volta ao plano atual e mantém Leve', async (t) => {
  const c = await cenario(t, { grupo: grupoComReducao(), identidade: 'p4' });
  c.ui.abrir(RESUMO);
  await c.apertar('Menos transferências');
  await c.apertar('Leve — valores arredondados');
  assert.equal(temOtimizacao(c.ui), true);
  await revisarRecebimento(c, '2033');
  await c.apertar('Registrar recebimento manual');
  assert.equal(temOtimizacao(c.ui), false);
  assert.equal(c.ui.botao('Leve — valores arredondados').props.accessibilityState.selected, true);
  await c.apertar('Mandar no grupo');
  assert.doesNotMatch(c.ui.mensagens.at(-1), /Plano simplificado/);
  assert.equal(c.estado().historico.eventos.length, 1);
  await c.despesa({ id: 'reabre', valorCentavos: 2033, pagadorId: 'p4', consumidoresIds: ['p1'] });
  assert.equal(c.ui.botao('Plano atual').props.accessibilityState.selected, true);
  assert.equal(c.estado().historico.eventos.length, 1);
});

test('nova despesa elimina a economia sem gerar acerto e o seletor volta no plano atual se houver novo ganho', async (t) => {
  const c = await cenario(t, { grupo: grupoComReducao(), identidade: null });
  c.ui.abrir(RESUMO);
  await c.apertar('Menos transferências');
  await c.despesa({ id: 'acrescimo', valorCentavos: 500, pagadorId: 'p3', consumidoresIds: ['p1'] });
  assert.equal(temOtimizacao(c.ui), false);
  await c.apertar('Mandar no grupo');
  assert.doesNotMatch(c.ui.mensagens.at(-1), /Plano simplificado/);
  await c.despesa({ id: 'compensa', valorCentavos: 500, pagadorId: 'p1', consumidoresIds: ['p3'] });
  assert.equal(c.ui.botao('Plano atual').props.accessibilityState.selected, true);
  assert.equal(c.estado().historico.eventos.length, 0);
});

test('nova despesa e compartilhamento de sessão distinguem gasto original de pendência atual', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  await c.declarar();
  c.identidade('p1');
  await c.apertar('Já recebi');
  await c.apertar('Confirmar recebimento');
  await c.despesa({ id: 'nova', valorCentavos: 500, consumidoresIds: ['p2'], ocorridaEm: '2032-06-15T19:30:00Z' });
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, 1833);
  await c.encerrar();
  c.ui.abrir('app/(abas)/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx');
  await c.apertar('Saldos');
  assert.match(c.ui.texto(), /Saldo original das despesas desta sessão/);
  assert.match(c.ui.texto(), /antes dos pagamentos e ajustes/);
  await c.apertar('Ver saldo pendente do grupo');
  assert.equal(c.ui.navegacoes.at(-1)[1].pathname, '/grupos/[grupoId]/resumo');
  await c.apertar('Mandar a conta no grupo');
  assert.match(c.ui.mensagens.at(-1), /Referência original da sessão/);
  assert.match(c.ui.mensagens.at(-1), /Pendências atuais de/);
  assert.match(c.ui.mensagens.at(-1), /R\$ 18,33/);
});

test('sem identidade não oferece autoria, e os modos preservam exato, excedente e seleção acessível', async (t) => {
  const c = await cenario(t, { valor: 3350, identidade: null });
  c.ui.abrir(RESUMO);
  assert.equal(c.ui.todos().some((n) => n.props.accessibilityLabel === 'Já paguei'), false);
  assert.ok(c.ui.botao('Escolher meu nome'));
  await c.apertar('Leve — valores arredondados');
  assert.equal(c.ui.botao('Leve — valores arredondados').props.accessibilityState.selected, true);
  assert.match(c.ui.texto(), /34,00/);
  assert.match(c.ui.texto(), /33,50/);
  assert.match(c.ui.texto(), /concordância entre vocês/);
  assert.equal(c.chamadas.length, 0);
  c.identidade('p2');
  await c.apertar('Leve — valores arredondados');
  await c.apertar('Já paguei');
  assert.equal(c.ui.campo().props.value, '33,50', 'excedente da sugestão não preenche um pagamento acima da dívida');
  c.ui.campo().props.onChangeText('34,00');
  c.ui.renderizar();
  await c.apertar('Revisar pagamento');
  assert.match(c.ui.texto(), /supera o saldo transferível/);
  assert.equal(c.chamadas.length, 0);
});

test('nova despesa pode invalidar uma confirmação antiga; a tela mantém a declaração e permite recusá-la', async (t) => {
  const c = await cenario(t);
  c.ui.abrir(RESUMO);
  await c.declarar();
  await c.despesa({ id: 'inverte', valorCentavos: 5000, consumidoresIds: ['p1'], pagadorId: 'p2', ocorridaEm: '2032-06-15T19:30:00Z' });
  c.identidade('p1');
  await c.apertar('Já recebi');
  await c.apertar('Confirmar recebimento');
  assert.match(c.ui.texto(), /supera o saldo transferível/);
  assert.equal(c.estado().operacoes[0].estado, 'declarado');
  assert.equal(c.estado().saldosPendentes[0].saldoPendenteCentavos, -1667);
  await c.apertar('Voltar sem decidir');
  await c.apertar('Recusar declaração');
  await c.apertar('Confirmar recusa');
  assert.equal(c.estado().operacoes[0].estado, 'recusado');
});
