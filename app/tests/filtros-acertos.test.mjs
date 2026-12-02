import assert from 'node:assert/strict';
import test from 'node:test';

import { touchTarget } from '../src/constants/racha.ts';
import { criarHistoricoAcertos, registrarEventoAcerto } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { renomearGrupo, renomearParticipante } from '../src/domain/grupos.ts';
import { saldoLiquidoPrevisto } from '../src/features/acertos-apresentacao.ts';
import { chaveContraparte, filtrarAcertos, filtrosDisponiveis, opcoesDeAcertos, SEM_FILTROS } from '../src/features/filtros-acertos.ts';
import { meuPainel, totaisDosAcertos } from '../src/features/quem-sou.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

const ACERTOS = 'app/(abas)/acertos.tsx';

function grupo(id, valorCentavos, direcao, nome = 'Faculdade') {
  const comNome = renomearParticipante(renomearGrupo(criarContexto(3, id), nome), 'p2', 'Paulo');
  const pagadorId = direcao === 'te-deve' ? 'p1' : 'p2';
  const consumidorId = direcao === 'te-deve' ? 'p2' : 'p1';
  return registrarDespesa(comNome, dadosDespesa({ valorCentavos, pagadorId, consumidoresIds: [consumidorId] }));
}

function tocar(ui, rotulo) {
  ui.botao(rotulo).props.onPress();
  ui.renderizar();
}

function folha(ui) {
  return ui.todos().find((no) => no.type === 'Modal');
}

test('interseções usam IDs compostos e subtotal exato sem modificar o painel global', () => {
  const a = grupo('a', 5000, 'te-deve');
  const b = grupo('b', 4000, 'voce-deve');
  const c = grupo('c', 3000, 'te-deve', 'Amigos');
  const fora = grupo('fora', 7000, 'voce-deve');
  const grupos = [a, b, c, fora];
  const painel = meuPainel(grupos, { a: 'p1', b: 'p1', c: 'p1' });
  const opcoes = opcoesDeAcertos(grupos, { a: 'p1', b: 'p1', c: 'p1' });
  assert.deepEqual(opcoes.grupos.map((g) => g.rotulo), ['Amigos', 'Faculdade (grupo 1)', 'Faculdade (grupo 2)']);
  assert.equal(opcoes.pessoas.length, 3);
  assert.deepEqual(painel.semEscolha.map((g) => g.id), ['fora']);
  assert.notEqual(chaveContraparte('a/b', 'c'), chaveContraparte('a', 'b/c'));

  const receber = ['a', 'c'];
  const pagar = ['b'];
  for (const [direcao, ids] of [['todos', ['a', 'b', 'c']], ['te-deve', receber], ['voce-deve', pagar]]) {
    for (const grupoId of [null, 'a', 'b', 'c']) {
      for (const idPessoa of [null, 'a', 'b', 'c']) {
        const pessoa = idPessoa ? chaveContraparte(idPessoa, 'p2') : null;
        const resultado = filtrarAcertos(painel.acertos, { direcao, grupoId, pessoa });
        const esperado = ids.filter((id) => [grupoId, idPessoa].every((escolhido) => !escolhido || escolhido === id));
        assert.deepEqual(resultado.map((item) => item.grupoId), esperado);
        const centavos = { a: 5000, b: -4000, c: 3000 };
        assert.equal(saldoLiquidoPrevisto(totaisDosAcertos(resultado)), esperado.reduce((soma, id) => soma + centavos[id], 0));
      }
    }
  }
  assert.equal(painel.teDevemCentavos, 8000);
  assert.equal(painel.voceDeveCentavos, 4000);
  assert.equal(saldoLiquidoPrevisto(painel), 4000);
  assert.deepEqual(filtrarAcertos(painel.acertos, SEM_FILTROS), painel.acertos);
});

test('ausência de identidade e saldo zerado mantêm as opções coerentes', () => {
  const g = grupo('a', 2000, 'voce-deve');
  const filtros = { direcao: 'voce-deve', pessoa: chaveContraparte(g.id, 'p2'), grupoId: g.id };
  const escolhas = { a: 'p1' };
  const opcoes = opcoesDeAcertos([g], escolhas);
  assert.equal(filtrosDisponiveis(filtros, opcoes), filtros);
  const vazio = opcoesDeAcertos([g], {});
  assert.deepEqual(filtrosDisponiveis(filtros, vazio), { ...SEM_FILTROS, direcao: 'voce-deve' });
  assert.deepEqual(vazio.grupos, []);
  assert.deepEqual(vazio.pessoas, []);

  const zero = registrarDespesa(criarContexto(2), dadosDespesa({ pagadorId: 'p1', consumidoresIds: ['p1'] }));
  const painel = meuPainel([zero], { [zero.id]: 'p1' });
  assert.deepEqual(painel.acertos, []);
  assert.equal(saldoLiquidoPrevisto(totaisDosAcertos(painel.acertos)), 0);
});

test('a tela combina filtros, expõe a seleção e limpa sem alterar o saldo global', () => {
  const grupos = [grupo('a', 5000, 'te-deve'), grupo('b', 4000, 'voce-deve'), grupo('fora', 1000, 'te-deve', 'Outro grupo')];
  const ui = componentes({ grupos: () => ({ grupos }), quemSou: () => ({ escolhas: { a: 'p1', b: 'p1' } }) });
  ui.abrir(ACERTOS);
  const linhas = () => ui.todos().filter((no) => no.props.accessibilityHint === 'Abre o acerto deste grupo');
  const global = () => ui.texto().match(/Saldo líquido previsto.*?(?=COM QUEM)/)?.[0];
  const original = global();
  assert.equal(linhas().length, 2);
  assert.match(original, /\+\sR\$\s10,00/);
  assert.equal(ui.botao('Todos').props.accessibilityState.selected, true);
  assert.equal(folha(ui), undefined);
  assert.equal(ui.todos().some((no) => no.props.accessibilityRole === 'radio'), false);
  tocar(ui, 'A receber');
  tocar(ui, 'Pessoa, Todas as pessoas');
  assert.ok(folha(ui));
  assert.equal(ui.botao('Pessoa, Todas as pessoas').props.accessibilityState.expanded, true);
  assert.ok(ui.botao('Paulo, Faculdade (grupo 2)'));
  tocar(ui, 'Paulo, Faculdade (grupo 1)');
  assert.equal(folha(ui), undefined);
  assert.equal(ui.botao('Pessoa, Paulo · Faculdade (grupo 1)').props.accessibilityState.selected, true);
  tocar(ui, 'Pessoa, Paulo · Faculdade (grupo 1)');
  assert.equal(ui.botao('Paulo, Faculdade (grupo 1)').props.accessibilityState.checked, true);
  tocar(ui, 'Fechar');
  tocar(ui, 'Grupo, Todos os grupos');
  tocar(ui, 'Faculdade (grupo 1)');
  assert.equal(folha(ui), undefined);
  assert.equal(ui.botao('Grupo, Faculdade (grupo 1)').props.accessibilityState.selected, true);
  assert.equal(linhas().length, 1);
  linhas()[0].props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.grupoId, 'a');
  assert.match(ui.texto(), /Saldo dos resultados filtrados \+\sR\$\s50,00/);
  assert.equal(global(), original);
  tocar(ui, 'Grupo, Faculdade (grupo 1)');
  tocar(ui, 'Faculdade (grupo 2)');
  assert.match(ui.texto(), /Nenhum acerto encontrado/);
  assert.match(ui.texto(), /FORA DA SOMA/);
  tocar(ui, 'Limpar filtros');
  assert.equal(linhas().length, 2);
  assert.equal(ui.botao('Todos').props.accessibilityState.selected, true);
  assert.equal(ui.botao('Pessoa, Todas as pessoas').props.accessibilityState.selected, false);
  assert.equal(ui.botao('Grupo, Todos os grupos').props.accessibilityState.selected, false);
  assert.doesNotMatch(ui.texto(), /Saldo dos resultados filtrados/);
});

test('recusar ou confirmar atualiza valores mantendo os filtros válidos e o acesso aos registros', () => {
  const g = grupo('a', 5000, 'te-deve');
  let h = criarHistoricoAcertos(g.id);
  const ui = componentes({
    grupos: () => ({ grupos: [g], historicos: { [g.id]: h } }),
    quemSou: () => ({ escolhas: { [g.id]: 'p1' } }),
  });
  ui.abrir(ACERTOS);
  tocar(ui, 'A receber');
  tocar(ui, 'Pessoa, Todas as pessoas');
  tocar(ui, 'Paulo, Faculdade');

  function evento(tipo, operacaoId, dados = {}) {
    h = registrarEventoAcerto(g, h, {
      id: `evento-${h.versao}`, tipo, operacaoId, autorId: 'p1', ocorridoEm: '2032-06-15T20:00:00Z', ...dados,
    }, h.versao);
    ui.renderizar();
  }
  function declarar(id, valorCentavos) {
    evento('pagamento_declarado', id, { deParticipanteId: 'p2', paraParticipanteId: 'p1', autorId: 'p2', valorCentavos });
  }
  declarar('recusa', 2000);
  evento('pagamento_recusado', 'recusa');
  assert.match(ui.texto(), /Saldo dos resultados filtrados \+\sR\$\s50,00/);
  declarar('parcial', 2000);
  evento('pagamento_confirmado', 'parcial');
  assert.match(ui.texto(), /Saldo dos resultados filtrados \+\sR\$\s30,00/);
  declarar('restante', 3000);
  evento('pagamento_confirmado', 'restante');
  assert.equal(ui.botao('Pessoa, Paulo · Faculdade').props.accessibilityState.selected, true);
  assert.match(ui.texto(), /Nenhum acerto encontrado/);
  assert.match(ui.texto(), /Saldo dos resultados filtrados R\$\s0,00/);
  const historico = ui.todos().find((no) => no.props.accessibilityHint === 'Abre as declarações e o histórico financeiro deste grupo');
  assert.ok(historico);
  historico.props.onPress();
  assert.equal(ui.navegacoes.at(-1)[1].params.historico, '1');
});

test('a folha mantém listas longas roláveis e pode fechar pelos gestos acessíveis sem escolher', () => {
  const opcoes = Array.from({ length: 75 }, (_, i) => ({ id: String(i), nome: `Pessoa ${i + 1}`, contexto: 'Faculdade' }));
  const escolhas = [];
  const ui = componentes({});
  ui.abrir('components/seletor-filtro.tsx', {
    exportado: 'SeletorFiltro', titulo: 'Pessoa', todos: 'Todas as pessoas', opcoes, valor: '0',
    onChange: (id) => escolhas.push(id),
  });
  const gatilho = 'Pessoa, Pessoa 1 · Faculdade';
  const botao = ui.botao(gatilho);
  assert.ok(botao.props.style({ pressed: false })[0].minHeight >= touchTarget);
  assert.equal(botao.props.accessibilityState.expanded, false);
  assert.equal(folha(ui), undefined);

  tocar(ui, gatilho);
  assert.equal(folha(ui).props.presentationStyle, 'pageSheet');
  assert.equal(folha(ui).props.allowSwipeDismissal, true);
  const scroll = ui.todos(folha(ui)).find((no) => no.type === 'ScrollView');
  assert.equal(scroll.props.style.flex, 1);
  assert.ok(ui.todos(scroll).includes(ui.botao('Pessoa 75, Faculdade')));
  folha(ui).props.onRequestClose();
  ui.renderizar();
  assert.equal(folha(ui), undefined);
  assert.deepEqual(escolhas, []);

  tocar(ui, gatilho);
  const area = ui.todos(folha(ui)).find((no) => no.props.accessibilityViewIsModal);
  area.props.onAccessibilityEscape();
  ui.renderizar();
  assert.equal(folha(ui), undefined);
  assert.deepEqual(escolhas, []);

  tocar(ui, gatilho);
  tocar(ui, 'Todas as pessoas');
  assert.deepEqual(escolhas, [null]);
  assert.equal(folha(ui), undefined);
});
