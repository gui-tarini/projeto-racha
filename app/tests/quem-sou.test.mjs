import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { cadastrarParticipante, criarGrupo } from '../src/domain/grupos.ts';
import { iniciarSessao } from '../src/domain/sessoes.ts';
import { escolher, escolhasDaIdentidade, euNoGrupo, gravarIdentidade, lerEscolhas, lerIdentidade, meuPainel, meusNomes, nomesDisponiveis, situacaoParaMim } from '../src/features/quem-sou.ts';

const T0 = '2026-11-26T12:00:00.000Z';

function grupo(id, pagadorId, valorCentavos, consumidoresIds = ['gui', 'lia', 'teo']) {
  let g = criarGrupo({ id, nome: `Grupo ${id}` });
  for (const [pid, nome] of [['gui', 'Gui'], ['lia', 'Lia'], ['teo', 'Teo']]) {
    g = cadastrarParticipante(g, { id: pid, nome });
  }
  if (valorCentavos === undefined) return g;
  return registrarDespesa(iniciarSessao(g, { id: 's', nome: 'Pizza', inicioEm: T0 }), {
    id: 'd', sessaoId: 's', descricao: 'Pizza', valorCentavos, ocorridaEm: T0, pagadorId, consumidoresIds,
  });
}

test('preferência inválida vira nada escolhido', () => {
  for (const texto of [null, '', 'x{', '[1]', '"gui"', 'null', '{"g":3}']) {
    assert.deepEqual(lerEscolhas(texto), {}, String(texto));
  }
  assert.deepEqual(lerEscolhas('{"g":"gui","h":null}'), { g: 'gui' });
});

test('escolher, desmarcar e ignorar quem não existe mais', () => {
  const g = grupo('g');
  const um = escolher({}, 'g', 'gui');
  assert.equal(euNoGrupo(g, um).nome, 'Gui');
  assert.deepEqual(escolher(um, 'g', null), {});
  assert.deepEqual(um, { g: 'gui' }, 'não altera o mapa anterior');
  assert.equal(euNoGrupo(g, { g: 'sumiu' }), undefined);
  assert.equal(meusNomes([g], {}), null);
  assert.equal(meusNomes([g, grupo('h')], { g: 'gui', h: 'gui' }), 'Gui');
  assert.equal(meusNomes([g, grupo('h')], { g: 'gui', h: 'lia' }), 'Gui, Lia');
});

test('meu painel separa o que te devem do que você deve, sem compensar grupos', () => {
  // No grupo "um" Gui recebe 600; no "dois", deve 100 para Lia.
  const grupos = [grupo('um', 'gui', 900), grupo('dois', 'lia', 300), grupo('tres', 'teo', 300)];
  const painel = meuPainel(grupos, { um: 'gui', dois: 'gui' });
  assert.equal(painel.teDevemCentavos, 600);
  assert.equal(painel.voceDeveCentavos, 100);
  assert.equal(painel.gruposComEscolha, 2);
  assert.deepEqual(painel.semEscolha.map((g) => g.id), ['tres']);
  assert.deepEqual(painel.acertos.map((a) => [a.grupoId, a.direcao, a.nome, a.valorCentavos]), [
    ['um', 'te-deve', 'Lia', 300], ['um', 'te-deve', 'Teo', 300], ['dois', 'voce-deve', 'Lia', 100],
  ]);
  assert.deepEqual(meuPainel(grupos, {}).acertos, []);
  // Grupo sem despesas não pede escolha.
  assert.deepEqual(meuPainel([grupo('vazio')], {}).semEscolha, []);
});

test('identidade global sobrevive à serialização e resolve somente correspondências únicas', () => {
  const primeiro = grupo('g');
  let segundo = criarGrupo({ id: 'h', nome: 'Outros' });
  segundo = cadastrarParticipante(segundo, { id: 'gui-em-h', nome: '  GUI  ' });
  const semGui = criarGrupo({ id: 'i', nome: 'Sem Gui' });
  const comHomonimos = cadastrarParticipante(grupo('j'), { id: 'outro-gui', nome: 'gui' });
  const grupos = [primeiro, segundo, semGui, comHomonimos];
  const suaIdentidade = lerIdentidade(gravarIdentidade('Gui'));
  assert.deepEqual(nomesDisponiveis(grupos), ['Gui', 'Lia', 'Teo']);
  assert.deepEqual(escolhasDaIdentidade(grupos, suaIdentidade), { g: 'gui', h: 'gui-em-h' });
  assert.deepEqual(escolhasDaIdentidade(grupos, lerIdentidade(gravarIdentidade(null))), {});
});

test('preferência antiga por grupo continua legível até escolher um nome para o app', () => {
  const grupos = [grupo('g'), grupo('h')];
  const antiga = lerIdentidade('{"g":"gui","h":"lia"}');
  assert.equal(antiga.nome, null);
  assert.deepEqual(escolhasDaIdentidade(grupos, antiga), { g: 'gui', h: 'lia' });
  assert.deepEqual(escolhasDaIdentidade(grupos, lerIdentidade(gravarIdentidade('Gui'))), { g: 'gui', h: 'gui' });
});

test('situação do cartão muda com o ponto de vista', () => {
  const g = grupo('g', 'gui', 1000, ['gui', 'lia']);
  assert.deepEqual(situacaoParaMim(g, {}), { tipo: 'pendente', valorCentavos: 500 });
  assert.deepEqual(situacaoParaMim(g, { g: 'gui' }), { tipo: 'receber', valorCentavos: 500 });
  assert.deepEqual(situacaoParaMim(g, { g: 'lia' }), { tipo: 'pagar', valorCentavos: 500 });
  assert.deepEqual(situacaoParaMim(g, { g: 'teo' }), { tipo: 'voce-zerado' });
  assert.deepEqual(situacaoParaMim(grupo('g'), { g: 'gui' }), { tipo: 'sem-despesas' });
  assert.deepEqual(situacaoParaMim(grupo('g', 'gui', 100, ['gui']), { g: 'gui' }), { tipo: 'acertado' });
});
