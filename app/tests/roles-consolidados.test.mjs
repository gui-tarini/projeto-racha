import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { cadastrarParticipante, criarGrupo, renomearGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao, iniciarSessao } from '../src/domain/sessoes.ts';
import { agruparPorMes, rolesConsolidados } from '../src/features/roles.ts';
import { componentes } from './fixtures/componentes.mjs';
import { dadosDespesa, SESSAO_ID } from './fixtures/nucleo.mjs';

const HISTORICO = 'app/(abas)/grupos/historico.tsx';
const LISTA = 'app/(abas)/grupos/index.tsx';

function grupo(id, inicioEm, fimEm, nomePessoa) {
  let g = criarGrupo({ id, nome: 'Faculdade' });
  g = cadastrarParticipante(g, { id: 'p1', nome: nomePessoa });
  g = cadastrarParticipante(g, { id: 'p2', nome: 'Bia' });
  g = iniciarSessao(g, { id: SESSAO_ID, nome: 'Encontro', inicioEm });
  if (!fimEm) return g;
  g = registrarDespesa(g, dadosDespesa({
    consumidoresIds: ['p2'], valorCentavos: 2000, ocorridaEm: fimEm,
  }));
  return encerrarSessao(g, SESSAO_ID, fimEm);
}

const aberto = grupo('aberto', '2032-07-10T18:00:00Z', null, 'Lia');
const fechado = grupo('fechado', '2032-04-01T18:00:00Z', '2032-08-03T20:00:00Z', 'João');
const semRoles = criarGrupo({ id: 'vazio', nome: 'Grupo sem rolês' });

function montar(grupos, parametros = {}) {
  const dados = { grupos, carregando: false, erro: null };
  return { dados, ui: componentes({ grupos: () => dados, quemSou: () => ({ escolhas: {} }), parametros }) };
}

function tocar(ui, rotulo) {
  const expansivel = ui.todos().find((no) => no.props.accessibilityState?.expanded !== undefined && ui.texto(no).trim() === rotulo);
  (expansivel ?? ui.botao(rotulo)).props.onPress();
  ui.renderizar();
}

function linhas(ui) {
  return ui.todos().filter((no) => ['Abre a comanda fechada', 'Abre a comanda em andamento'].includes(no.props.accessibilityHint));
}

test('visão consolidada ordena pela data de encerramento ou, no rolê aberto, pelo início', () => {
  const roles = rolesConsolidados([aberto, fechado, semRoles]);
  assert.deepEqual(roles.map((r) => r.grupoId), ['fechado', 'aberto']);
  assert.deepEqual(agruparPorMes(roles).map((m) => m.chave), ['2032-08', '2032-07']);
  assert.deepEqual(rolesConsolidados([]), []);
  const semData = { ...aberto, sessoes: aberto.sessoes.map((s) => ({ ...s, inicioEm: '' })) };
  assert.equal(agruparPorMes(rolesConsolidados([semData, fechado])).at(-1).titulo, 'Sem data registrada');
});

test('lista de Grupos abre consulta geral mesmo sem rolês encerrados', () => {
  const { ui } = montar([aberto]);
  ui.abrir(LISTA);
  tocar(ui, 'Ver todos os rolês');
  assert.equal(ui.navegacoes.at(-1)[1], '/grupos/historico');
  ui.abrir(HISTORICO);
  assert.match(ui.texto(), /Seus rolês/);
  assert.equal(ui.botao('Todos').props.accessibilityState.selected, true);
  assert.equal(linhas(ui).length, 1);
  assert.match(linhas(ui)[0].props.accessibilityLabel, /Aberto.*Sem despesas/);
  assert.doesNotMatch(ui.texto(linhas(ui)[0]), /R\$/);
  tocar(ui, 'Encerrados');
  assert.match(ui.texto(), /Nenhum rolê encerrado/);
  tocar(ui, 'Ver todos os rolês');
  assert.equal(linhas(ui).length, 1);
});

test('abertos, encerrados, grupo e busca distinguem homônimos e abrem por IDs', () => {
  const { ui } = montar([aberto, fechado, semRoles]);
  ui.abrir(HISTORICO);
  const todas = linhas(ui);
  assert.match(todas[0].props.accessibilityLabel, /Faculdade \(grupo 2\).*Encerrado.*R\$ 20,00/);
  assert.match(todas[1].props.accessibilityLabel, /Faculdade \(grupo 1\).*Aberto/);
  tocar(ui, 'Encerrados');
  assert.equal(linhas(ui).length, 1);
  ui.campo().props.onChangeText('joao');
  ui.renderizar();
  assert.equal(linhas(ui).length, 1);
  linhas(ui)[0].props.onPress();
  const [, destino] = ui.navegacoes.at(-1);
  assert.equal(destino.pathname, '/grupos/[grupoId]/sessoes/[sessaoId]');
  assert.equal(destino.params.grupoId, fechado.id);
  assert.equal(destino.params.sessaoId, SESSAO_ID);
  ui.renderizar();
  assert.equal(ui.campo().props.value, 'joao');
  assert.equal(ui.botao('Encerrados').props.accessibilityState.selected, true);

  ui.campo().props.onChangeText('');
  ui.renderizar();
  tocar(ui, 'Todos os grupos');
  tocar(ui, 'Faculdade (grupo 1)');
  assert.equal(linhas(ui).length, 0);
  tocar(ui, 'Abertos');
  linhas(ui)[0].props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, aberto.id);
  assert.equal(ui.navegacoes.at(-1)[1].params.sessaoId, SESSAO_ID);
});

test('histórico por grupo abre em Encerrados e mantém contexto de origem', () => {
  const { ui } = montar([aberto, fechado], { grupoId: fechado.id });
  ui.abrir(HISTORICO);
  assert.match(ui.texto(), /Histórico do grupo/);
  assert.match(ui.texto(), /Grupo · Faculdade \(grupo 2\)/);
  assert.equal(ui.botao('Encerrados').props.accessibilityState.selected, true);
  assert.equal(linhas(ui).length, 1);
  tocar(ui, 'Todos');
  assert.equal(linhas(ui).length, 1);
  assert.match(linhas(ui)[0].props.accessibilityLabel, /Encerrado/);
});

test('a mesma tela acompanha Faculdade, Amigos e a consulta geral ao mudar o parâmetro de entrada', () => {
  const faculdade = fechado;
  const amigos = renomearGrupo(grupo('amigos', '2032-05-01T18:00:00Z', '2032-09-03T20:00:00Z', 'Lia'), 'Amigos');
  const parametros = { grupoId: faculdade.id };
  const { ui } = montar([faculdade, amigos], parametros);
  ui.abrir(HISTORICO);
  assert.equal(linhas(ui).length, 1);
  assert.match(linhas(ui)[0].props.accessibilityLabel, /Faculdade/);
  ui.campo().props.onChangeText('João');
  ui.renderizar();
  tocar(ui, 'Todos');

  parametros.grupoId = amigos.id;
  ui.renderizar();
  assert.equal(ui.botao('Encerrados').props.accessibilityState.selected, true);
  assert.equal(ui.campo().props.value, '');
  assert.equal(linhas(ui).length, 1);
  assert.match(linhas(ui)[0].props.accessibilityLabel, /Amigos/);

  delete parametros.grupoId;
  ui.renderizar();
  assert.match(ui.texto(), /Seus rolês/);
  assert.equal(ui.botao('Todos').props.accessibilityState.selected, true);
  assert.equal(linhas(ui).length, 2);
});

test('busca e filtros manuais sobrevivem a interações e alterações sem troca do grupo de entrada', () => {
  const parametros = { grupoId: fechado.id };
  const { ui } = montar([aberto, fechado], parametros);
  ui.abrir(HISTORICO);
  tocar(ui, 'Grupo · Faculdade (grupo 2)');
  tocar(ui, 'Faculdade (grupo 1)');
  tocar(ui, 'Abertos');
  ui.campo().props.onChangeText('Encontro');
  ui.renderizar();
  assert.equal(linhas(ui).length, 1);
  linhas(ui)[0].props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, aberto.id);

  parametros.origem = 'retorno';
  ui.renderizar();
  assert.equal(ui.botao('Abertos').props.accessibilityState.selected, true);
  assert.match(ui.texto(), /Grupo · Faculdade \(grupo 1\)/);
  assert.equal(ui.campo().props.value, 'Encontro');
  assert.equal(linhas(ui).length, 1);
});

test('ausência de rolês é distinta de ausência de abertos, carregamento e falha', () => {
  const { ui, dados } = montar([fechado]);
  ui.abrir(HISTORICO);
  tocar(ui, 'Abertos');
  assert.match(ui.texto(), /Nenhum rolê aberto/);
  tocar(ui, 'Todos');
  dados.grupos = [semRoles];
  ui.renderizar();
  assert.match(ui.texto(), /Nenhum rolê por aqui/);
  tocar(ui, 'Ver grupos');
  assert.deepEqual(ui.navegacoes.at(-1), ['dismissTo', '/grupos']);
  dados.carregando = true;
  ui.renderizar();
  assert.match(ui.texto(), /Abrindo suas comandas/);
  dados.carregando = false;
  dados.erro = 'Falha no carregamento';
  ui.renderizar();
  assert.match(ui.texto(), /Não deu pra abrir/);
  assert.doesNotMatch(ui.texto(), /Nenhum rolê/);
});
