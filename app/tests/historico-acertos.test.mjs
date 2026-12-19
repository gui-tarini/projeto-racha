import assert from 'node:assert/strict';
import test from 'node:test';

import { color } from '../src/constants/racha.ts';
import { calcularSaldosPendentes, criarHistoricoAcertos, registrarEventoAcerto } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { renomearParticipante } from '../src/domain/grupos.ts';
import { formatarDataHora, historicoFinanceiro } from '../src/features/acertos-apresentacao.ts';
import { formatarCentavos } from '../src/features/valores.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

function montar(grupo, historico, abertaInicial = true) {
  const ui = componentes({});
  ui.abrir('components/historico-acertos.tsx', { exportado: 'HistoricoAcertosGrupo', grupo, historico, abertaInicial });
  return ui;
}

function pagar(grupo, historico, tipo, operacaoId, props = {}) {
  return registrarEventoAcerto(grupo, historico, {
    id: `evento-${historico.versao + 1}`, tipo, operacaoId, autorId: 'p2',
    ocorridoEm: `2032-06-15T19:${10 + historico.versao}:00Z`, ...props,
  }, historico.versao);
}

const partes = { deParticipanteId: 'p2', paraParticipanteId: 'p1' };

test('o histórico de um grupo quitado apresenta os oito tipos, valores e autores na ordem de gravação inversa', () => {
  const grupo = registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos: 4500, consumidoresIds: ['p2'] }));
  let h = criarHistoricoAcertos(grupo.id);
  for (const [operacao, tipo, valor, autor] of [
    ['confirmado', 'pagamento_confirmado', 2000, 'p1'],
    ['recusado', 'pagamento_recusado', 700, 'p1'],
    ['cancelado', 'pagamento_cancelado', 1500, 'p2'],
  ]) {
    h = pagar(grupo, h, 'pagamento_declarado', operacao, { ...partes, valorCentavos: valor });
    h = pagar(grupo, h, tipo, operacao, { autorId: autor });
  }
  h = pagar(grupo, h, 'recebimento_registrado', 'recebido', { ...partes, valorCentavos: 2455, autorId: 'p1' });
  for (const [operacao, tipo] of [['recusa', 'ajuste_recusado'], ['aceite', 'ajuste_aceito']]) {
    h = pagar(grupo, h, 'ajuste_proposto', operacao, { ...partes, valorCentavos: 45, motivo: 'Centavos combinados com a galera' });
    h = pagar(grupo, h, tipo, operacao, { autorId: 'p1' });
  }
  assert.ok(calcularSaldosPendentes(grupo, h).every((saldo) => saldo.saldoPendenteCentavos === 0));
  const eventos = historicoFinanceiro(grupo, h);
  assert.deepEqual(eventos.map((e) => e.id), h.eventos.map((e) => e.id).reverse());

  const ui = montar(grupo, h);
  const linhas = ui.todos().filter((no) => no.props.accessibilityLabel?.includes('Informado por'));
  const esperado = [
    ['Perdão aceito', 'checkmark', color.positive], ['Perdão proposto', 'hourglass', color.ink],
    ['Perdão recusado', 'xmark', color.negative], ['Perdão proposto', 'hourglass', color.ink],
    ['Recebimento registrado', 'tray.and.arrow.down', color.positive],
    ['Pagamento cancelado', 'minus.circle', color.ink], ['Pagamento declarado', 'clock', color.ink],
    ['Pagamento recusado', 'xmark', color.negative], ['Pagamento declarado', 'clock', color.ink],
    ['Pagamento confirmado', 'checkmark', color.positive], ['Pagamento declarado', 'clock', color.ink],
  ];
  assert.equal(linhas.length, esperado.length);
  esperado.forEach(([titulo, nomeIcone, cor], i) => {
    const linha = linhas[i];
    const evento = eventos[i];
    assert.ok(linha.props.accessibilityLabel.startsWith(titulo));
    assert.match(linha.props.accessibilityLabel, /Pessoa 2 para Pessoa 1/);
    assert.ok(linha.props.accessibilityLabel.includes(formatarCentavos(evento.valorCentavos)));
    assert.ok(linha.props.accessibilityLabel.includes(formatarDataHora(evento.ocorridoEm)));
    assert.ok(linha.props.accessibilityLabel.includes(`Informado por ${evento.autor}`));
    const icone = ui.todos(linha).find((no) => no.type === 'SymbolView');
    assert.equal(icone.props.name.ios, nomeIcone);
    assert.equal(icone.props.tintColor, cor);
    assert.ok(ui.todos(linha).some((no) => no.props.accessibilityElementsHidden
      && no.props.importantForAccessibility === 'no-hide-descendants' && ui.todos(no).includes(icone)));
  });
  assert.match(ui.texto(linhas[0]), /Abatimento da dívida por acordo/);
  assert.match(ui.texto(linhas[0]), /Centavos combinados com a galera/);
  assert.match(ui.texto(linhas[9]), /Confirmado manualmente pelo credor/);
  assert.match(ui.texto(linhas[10]), /Aguardando confirmação do credor/);
});

test('valor do histórico fica legível como texto separado mesmo com nomes e quantias longas', () => {
  const nome = 'Nome bastante comprido para uma linha pequena';
  const valorCentavos = Number.MAX_SAFE_INTEGER;
  const grupo = renomearParticipante(registrarDespesa(criarContexto(2), dadosDespesa({ valorCentavos, consumidoresIds: ['p2'] })), 'p2', nome);
  const h = pagar(grupo, criarHistoricoAcertos(grupo.id), 'pagamento_declarado', 'grande', { ...partes, valorCentavos });
  const ui = montar(grupo, h, false);
  assert.doesNotMatch(ui.texto(), /Pagamento declarado/);
  ui.todos().find((no) => no.props.accessibilityState?.expanded === false).props.onPress();
  ui.renderizar();
  const valor = ui.todos().find((no) => no.props.accessibilityLabel === formatarCentavos(valorCentavos));
  assert.ok(valor);
  assert.equal(valor.props.numberOfLines, undefined);
  assert.ok(valor.props.maxFontSizeMultiplier > 1);
  assert.ok(ui.texto().includes(nome));
});
