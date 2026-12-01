import assert from 'node:assert/strict';
import test from 'node:test';

import { coresDoAvatarGrupo, paletaAvatarGrupo, radius, touchTarget } from '../src/constants/racha.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { criarGrupo, renomearGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao } from '../src/domain/sessoes.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto, dadosDespesa, FIM, SESSAO_ID } from './fixtures/nucleo.mjs';

const DETALHE = 'app/(abas)/grupos/[grupoId]/index.tsx';
const LISTA = 'app/(abas)/grupos/index.tsx';
const HISTORICO = 'app/(abas)/grupos/historico.tsx';

function estilo(no) {
  const valores = typeof no.props.style === 'function' ? no.props.style({ pressed: false }) : no.props.style;
  return Object.assign({}, ...[valores].flat(Infinity).filter(Boolean));
}

function avataresDeGrupo(ui, dentro) {
  return ui.todos(dentro).filter((no) => {
    if (!no.props.accessibilityElementsHidden || no.props.importantForAccessibility !== 'no-hide-descendants') return false;
    const { width, height, borderRadius } = estilo(no);
    return width === height && [radius.field, radius.receipt].includes(borderRadius);
  });
}

test('cor usa todo o ID e continua estável acima da capacidade da paleta, inclusive após reordenação', () => {
  const ids = Array.from({ length: 50 }, (_, i) => `grupo-${i + 1}`);
  const cores = new Map(ids.map((id) => [id, coresDoAvatarGrupo(id)]));
  assert.equal(new Set(cores.values()).size, paletaAvatarGrupo.length);
  for (const id of [...ids].reverse()) assert.deepEqual(coresDoAvatarGrupo(id), cores.get(id));
});

test('grupos com a mesma inicial mantêm nomes acessíveis, formam quadrados e têm cores próprias pelo ID', () => {
  const grupos = [
    criarGrupo({ id: 'grupo-1', nome: 'Faculdade de Engenharia e Tecnologia' }),
    criarGrupo({ id: 'grupo-2', nome: 'Família' }),
  ];
  const ui = componentes({ grupos: () => ({ grupos }), quemSou: () => ({ escolhas: {} }) });
  ui.abrir(LISTA);
  for (const grupo of grupos) {
    const botao = ui.todos().find((no) => no.props.accessibilityLabel?.startsWith(`${grupo.nome}, `));
    assert.ok(botao);
    assert.ok(estilo(botao).minHeight >= touchTarget);
    const [avatar] = avataresDeGrupo(ui, botao);
    assert.equal(ui.texto(avatar), 'F');
    assert.equal(estilo(avatar).backgroundColor, coresDoAvatarGrupo(grupo.id).fundo);
    const nome = ui.todos(botao).find((no) => no.type === 'Text' && no.props.children === grupo.nome);
    assert.ok(nome);
    assert.equal(nome.props.numberOfLines, undefined);
  }
  assert.notEqual(...avataresDeGrupo(ui).map((avatar) => estilo(avatar).backgroundColor));
});

test('renomear e reabrir o grupo atualiza a letra e conserva a cor, sem persistir um campo novo', async () => {
  let grupo = criarContexto(1, 'grupo-3');
  const ui = componentes({
    parametros: { grupoId: grupo.id },
    grupos: () => ({ grupos: [grupo], atualizar: async (_id, atualizar) => { grupo = atualizar(grupo); } }),
  });
  ui.abrir(DETALHE);
  const [avatar] = avataresDeGrupo(ui);
  assert.equal(ui.texto(avatar), 'E');
  const fundo = estilo(avatar).backgroundColor;
  const campos = Object.keys(grupo);

  ui.botao(grupo.nome).props.onPress();
  ui.renderizar();
  const campo = ui.todos().find((no) => no.props.accessibilityLabel === 'Renomear galera');
  assert.equal(campo.props.autoFocus, true);
  campo.props.onChangeText('Águas de março');
  ui.renderizar();
  ui.botao('Salvar').props.onPress();
  await new Promise((resolver) => setImmediate(resolver));

  grupo = JSON.parse(JSON.stringify(grupo));
  ui.desmontar();
  ui.abrir(DETALHE);
  assert.ok(ui.botao('Águas de março'));
  const [depois] = avataresDeGrupo(ui);
  assert.equal(ui.texto(depois), 'Á');
  assert.equal(estilo(depois).backgroundColor, fundo);
  assert.deepEqual(Object.keys(grupo), campos);
});

test('grupo mantém a cor no Início, seletor, rolê, histórico e Acertos', () => {
  let grupo = renomearGrupo(criarContexto(2, 'grupo-4'), 'Amigos');
  grupo = registrarDespesa(grupo, dadosDespesa({ consumidoresIds: ['p2'] }));
  const ui = componentes({
    parametros: { grupoId: grupo.id, sessaoId: SESSAO_ID },
    grupos: () => ({ grupos: [grupo] }),
    quemSou: () => ({ escolhas: { [grupo.id]: 'p1' }, nome: 'Pessoa 1' }),
  });
  const fundo = coresDoAvatarGrupo(grupo.id).fundo;
  for (const [tela, quantidade] of [
    ['app/(abas)/index.tsx', 2],
    ['app/(abas)/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx', 1],
    ['app/(abas)/acertos.tsx', 1],
    ['app/(abas)/grupos/[grupoId]/resumo.tsx', 1],
  ]) {
    ui.abrir(tela);
    assert.equal(avataresDeGrupo(ui).length, quantidade, tela);
    for (const avatar of avataresDeGrupo(ui)) {
      assert.equal(estilo(avatar).backgroundColor, fundo, tela);
    }
  }
  ui.abrir('app/novo-role.tsx');
  const opcao = () => ui.todos().find((no) => no.props.accessibilityRole === 'radio' && no.props.accessibilityLabel?.startsWith('Amigos,'));
  assert.equal(opcao().props.accessibilityState.checked, true);
  ui.todos().find((no) => no.props.accessibilityLabel?.startsWith('Galera nova,')).props.onPress();
  ui.renderizar();
  assert.equal(opcao().props.accessibilityState.checked, false);
  assert.equal(estilo(avataresDeGrupo(ui, opcao())[0]).backgroundColor, fundo);

  grupo = encerrarSessao(grupo, SESSAO_ID, FIM);
  ui.abrir(HISTORICO);
  assert.equal(estilo(avataresDeGrupo(ui)[0]).backgroundColor, fundo);
});

test('os dois tamanhos já usados pelos avatares de pessoas continuam circulares', () => {
  const ui = componentes({});
  for (const [arquivo, diametro] of [['ui/pessoa.tsx', 44], ['components/avatar.tsx', 36]]) {
    ui.abrir(arquivo, { exportado: 'Avatar', nome: 'Ana' });
    const circulo = ui.todos().find((no) => estilo(no).borderRadius === diametro / 2);
    assert.ok(circulo);
    assert.equal(estilo(circulo).width, diametro);
    assert.equal(estilo(circulo).height, diametro);
    assert.equal(ui.texto(circulo), 'A');
  }
});

test('estados vazios de grupos e rolês orientam para ações existentes', () => {
  let grupos = [];
  const grupo = criarGrupo({ id: 'sem-role', nome: 'Amigos' });
  const ui = componentes({
    parametros: { grupoId: grupo.id }, grupos: () => ({ grupos }), quemSou: () => ({ escolhas: {} }),
  });
  ui.abrir(LISTA);
  assert.match(ui.texto(), /Nenhum grupo ainda/);
  ui.botao('Novo grupo').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].pathname, '/novo-role');
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, 'nova');

  grupos = [grupo];
  ui.abrir(DETALHE);
  assert.match(ui.texto(), /para registrar os gastos/);
  ui.botao('Começar rolê com essa galera').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, grupo.id);

  ui.abrir(HISTORICO);
  assert.match(ui.texto(), /Nenhum rolê encerrado/);
  ui.botao('Ver grupos').props.onPress();
  assert.deepEqual(ui.navegacoes.at(-1), ['dismissTo', '/grupos']);
});
