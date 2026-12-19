import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { criarGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao } from '../src/domain/sessoes.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto, dadosDespesa, FIM, SESSAO_ID } from './fixtures/nucleo.mjs';

const ACERTOS = 'app/(abas)/acertos.tsx';
const HISTORICO = 'app/(abas)/grupos/historico.tsx';
const COMANDA = 'app/(abas)/grupos/[grupoId]/sessoes/[sessaoId]/index.tsx';
const COM_GASTOS = registrarDespesa(criarContexto(2), dadosDespesa({ consumidoresIds: ['p2'] }));
const SEM_GASTOS = criarGrupo({ id: 'sem-gastos', nome: 'Sem gastos' });

function montar(grupos = [], escolhas = {}, parametros = {}) {
  const dados = { grupos, carregando: false, erro: null, recarregar() { dados.recarregado = true; } };
  const identidade = { escolhas, carregando: false, erro: null };
  const ui = componentes({ grupos: () => dados, quemSou: () => identidade, parametros });
  return { ui, dados, identidade };
}

test('instalação limpa no Início e Acertos dá acesso à criação do primeiro grupo', () => {
  const { ui } = montar();
  ui.abrir('app/(abas)/index.tsx');
  assert.match(ui.texto(), /Nenhum grupo ainda/);
  ui.botao('Começar um rolê').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1], '/novo-role');

  ui.abrir(ACERTOS);
  assert.match(ui.texto(), /Nenhum grupo ainda/);
  assert.doesNotMatch(ui.texto(), /ACERTADO|Saldo líquido previsto/);
  ui.botao('Novo grupo').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, 'nova');
});

test('em Acertos, grupo sem despesas orienta para a lista de grupos', () => {
  const { ui } = montar([SEM_GASTOS]);
  ui.abrir(ACERTOS);
  assert.match(ui.texto(), /Nenhuma despesa ainda/);
  assert.doesNotMatch(ui.texto(), /ACERTADO|Saldo líquido previsto/);
  ui.botao('Ver grupos').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1], '/grupos');
});

test('vínculo só com grupo sem gastos não produz saldo zerado para despesas fora da soma', () => {
  const semGastos = criarContexto(2, SEM_GASTOS.id);
  const { ui, identidade } = montar([COM_GASTOS, semGastos]);
  ui.abrir(ACERTOS);
  assert.match(ui.texto(), /Quem é você/);
  ui.botao('Escolher meu nome').props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1], '/quem-sou');

  identidade.escolhas = { [semGastos.id]: 'p1' };
  ui.renderizar();
  assert.match(ui.texto(), /Seu nome ainda não está associado aos grupos com gastos/);
  assert.doesNotMatch(ui.texto(), /ACERTADO|Saldo líquido previsto/);
});

test('um grupo incluído sem pendência não colore como acertados os grupos de fora', () => {
  const saldoZero = registrarDespesa(criarContexto(2, 'zerado'), dadosDespesa({ consumidoresIds: ['p1'] }));
  const { ui } = montar([COM_GASTOS, saldoZero], { [saldoZero.id]: 'p1' });
  ui.abrir(ACERTOS);
  assert.match(ui.texto(), /Há grupos fora da soma/);
  assert.match(ui.texto(), /FORA DA SOMA/);
  assert.doesNotMatch(ui.texto(), /ACERTADO/);
});

test('carregamentos de banco e identidade são distintos de falha e de tela vazia', () => {
  const { ui, dados, identidade } = montar([COM_GASTOS]);
  dados.carregando = true;
  ui.abrir(ACERTOS);
  assert.match(ui.texto(), /Abrindo suas comandas/);
  dados.carregando = false;
  identidade.carregando = true;
  ui.renderizar();
  assert.match(ui.texto(), /Carregando sua escolha/);
  assert.doesNotMatch(ui.texto(), /Não deu pra abrir|Quem é você/);

  identidade.carregando = false;
  identidade.erro = 'Falha na leitura da identidade';
  ui.renderizar();
  assert.match(ui.texto(), /Falha na leitura da identidade/);
  assert.ok(ui.botao('Escolher meu nome'));
  dados.erro = 'Falha de leitura do banco';
  ui.renderizar();
  assert.match(ui.texto(), /Falha de leitura do banco/);
  assert.doesNotMatch(ui.texto(), /ACERTADO|Saldo líquido previsto|Nenhum grupo ainda/);
  ui.botao('Tentar de novo').props.onPress();
  assert.equal(dados.recarregado, true);
});

test('histórico distingue busca sem resultados de ausência de rolês fechados', () => {
  const grupo = encerrarSessao(COM_GASTOS, SESSAO_ID, FIM);
  const { ui } = montar([grupo]);
  ui.abrir(HISTORICO);
  ui.campo().props.onChangeText('sem correspondência');
  ui.renderizar();
  assert.match(ui.texto(), /Nenhum rolê encontrado/);
  assert.doesNotMatch(ui.texto(), /Nenhum rolê encerrado/);
  ui.botao('Limpar busca').props.onPress();
  ui.renderizar();
  assert.match(ui.texto(), /Sessão de teste/);
});

test('comandas vazias dão instrução de despesa só quando o lançamento é possível', () => {
  const grupo = criarContexto(0);
  const { ui, dados } = montar([grupo], {}, { grupoId: grupo.id, sessaoId: SESSAO_ID });
  ui.abrir(COMANDA);
  assert.match(ui.texto(), /Adicione uma pessoa em Na mesa/);
  assert.equal(ui.botao('+ Nova despesa').props.disabled, true);
  dados.grupos = [criarContexto(1)];
  ui.renderizar();
  assert.match(ui.texto(), /Toque em Nova despesa/);
  assert.equal(ui.botao('+ Nova despesa').props.disabled, false);
  dados.grupos = [encerrarSessao(grupo, SESSAO_ID, FIM)];
  ui.renderizar();
  assert.match(ui.texto(), /A comanda foi encerrada sem gastos/);
});
