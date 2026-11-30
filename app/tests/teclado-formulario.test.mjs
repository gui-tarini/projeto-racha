import assert from 'node:assert/strict';
import test from 'node:test';

import { destinoDoFoco, sobreposicaoTeclado } from '../src/ui/medidas-formulario.ts';
import { componentes } from './fixtures/componentes.mjs';
import { criarContexto } from './fixtures/nucleo.mjs';

const disposicao = (height) => ({ nativeEvent: { layout: { height } } });
const quadro = (screenY) => ({ endCoordinates: { screenX: 0, screenY, width: 375, height: 320 } });

test('sobreposição usa a área real da tela, com cabeçalho, safe area e posição do modal', () => {
  const tela = { x: 0, y: 100, width: 375, height: 666 };
  const teclado = { x: 0, y: 490, width: 375, height: 310 };
  assert.equal(sobreposicaoTeclado(tela, teclado), 276);
  assert.equal(sobreposicaoTeclado({ ...tela, y: 176, height: 590 }, teclado), 276);
  assert.equal(sobreposicaoTeclado(tela, { ...teclado, y: 800 }), 0);
  assert.equal(sobreposicaoTeclado(tela, { ...teclado, height: 0 }), 0);
  assert.equal(sobreposicaoTeclado(tela, { ...teclado, x: 420 }), 0);
});

test('rolagem só muda quando necessário e prioriza o campo quando o erro é alto', () => {
  const entrada = { y: 380, altura: 70 };
  assert.equal(destinoDoFoco({ y: 350, altura: 125 }, entrada, 220, 200), 275);
  assert.equal(destinoDoFoco({ y: 350, altura: 125 }, entrada, 275, 200), null);
  assert.equal(destinoDoFoco({ y: 350, altura: 320 }, entrada, 270, 120), 330);
  assert.equal(destinoDoFoco({ y: 350, altura: 125 }, entrada, 400, 200), 350);
  assert.equal(destinoDoFoco({ y: 350, altura: 125 }, entrada, 400, 0), null);
});

function prepararTela({ arquivo = 'app/novo-role.tsx', plataforma = 'ios' } = {}) {
  const grupo = criarContexto(20);
  const ui = componentes({
    plataforma,
    parametros: { grupoId: grupo.id },
    grupos: () => ({ grupos: [grupo], carregando: false, erro: null, salvando: false }),
  });
  ui.abrir(arquivo);
  const scroll = () => ui.todos().find((no) => no.type === 'ScrollView');
  const area = () => ui.todos().find((no) => no.type === 'View' && no.props.ref && ui.todos(no).includes(scroll()));
  const campo = (rotulo) => ui.todos().find((no) => no.type === 'TextInput' && no.props.accessibilityLabel === rotulo);
  const destinos = [];
  const conteudo = {};
  area().props.ref.current = { measureInWindow: (callback) => callback(0, 88, 375, 678) };
  scroll().props.ref.current = {
    getInnerViewRef: () => conteudo,
    scrollTo: ({ y }) => {
      destinos.push(y);
      scroll().props.onScroll({ nativeEvent: { contentOffset: { y } } });
    },
  };
  function medirCampo(rotulo, medidas) {
    const entrada = campo(rotulo);
    const bloco = ui.todos().find((no) => no.props.collapsable === false && Array.isArray(no.props.children)
      && no.props.children.includes(entrada));
    bloco.props.ref.current = { measureLayout: (_ref, callback) => callback(0, medidas.y, 300, medidas.altura) };
    entrada.props.ref.current = { measureLayout: (_ref, callback) => callback(0, medidas.y + 24, 300, 52) };
    return bloco.props.onLayout;
  }
  return { ui, scroll, area, campo, destinos, medirCampo };
}

test('lista longa mantém o campo e a ação alcançáveis com teclado, erro e rodapé', () => {
  const { ui, scroll, area, campo, destinos, medirCampo } = prepararTela();
  const rotulo = 'Adicionar pessoa';
  const medidas = { y: 940, altura: 76 };
  const layoutCampo = medirCampo(rotulo, medidas);
  const naRolagem = (titulo) => ui.todos(scroll()).some((no) => no.props.accessibilityLabel === titulo);
  assert.equal(naRolagem('Abrir a comanda'), false);
  scroll().props.onLayout(disposicao(600));
  campo(rotulo).props.onFocus({});
  ui.emitirTeclado('keyboardWillChangeFrame', quadro(480));
  ui.avancarQuadro();
  assert.equal(area().props.style[1].paddingBottom, 286);
  assert.equal(naRolagem('Abrir a comanda'), true);
  assert.equal(scroll().props.keyboardShouldPersistTaps, 'handled');
  assert.equal(scroll().props.keyboardDismissMode, 'none');
  scroll().props.onLayout(disposicao(392));
  ui.avancarQuadro();
  assert.deepEqual(destinos, [624]);

  campo(rotulo).props.onChangeText('Pessoa 10');
  ui.renderizar();
  ui.botao('Adicionar Pessoa 10').props.onPress();
  ui.renderizar();
  assert.match(ui.texto(), /Pessoa 10 já está na lista/);
  assert.equal(ui.teclado.length, 0);
  medidas.altura = 112;
  layoutCampo();
  ui.avancarQuadro();
  assert.deepEqual(destinos, [624, 660]);

  const nome = 'Nome comprido para testar a digitação';
  campo(rotulo).props.onChangeText(nome);
  ui.renderizar();
  ui.emitirTeclado('keyboardDidHide');
  ui.avancarQuadro();
  assert.equal(area().props.style[1].paddingBottom, 0);
  assert.equal(naRolagem('Abrir a comanda'), false);
  assert.equal(campo(rotulo).props.value, nome);

  ui.emitirTeclado('keyboardWillChangeFrame', quadro(450));
  ui.avancarQuadro();
  assert.equal(area().props.style[1].paddingBottom, 316);
  ui.botao(`Adicionar ${nome}`).props.onPress();
  ui.renderizar();
  assert.equal(campo(rotulo).props.value, '');
  assert.match(ui.texto(), new RegExp(nome));
  assert.equal(ui.teclado.length, 0);
  ui.desmontar();
  assert.equal(ui.ouvintesTeclado(), 0);
  ui.avancarQuadro();
});

test('campo de renomeação com autoFocus é revelado mesmo se o quadro do teclado chegar antes', () => {
  const { ui, scroll, campo, destinos, medirCampo } = prepararTela({ arquivo: 'app/(abas)/grupos/[grupoId]/index.tsx' });
  ui.emitirTeclado('keyboardWillChangeFrame', quadro(480));
  ui.botao('Pessoa 20').props.onPress();
  ui.renderizar();
  const rotulo = 'Renomear Pessoa 20';
  assert.equal(campo(rotulo).props.autoFocus, true);
  medirCampo(rotulo, { y: 900, altura: 76 });
  campo(rotulo).props.onFocus({});
  ui.avancarQuadro();
  scroll().props.onLayout(disposicao(392));
  ui.avancarQuadro();
  assert.deepEqual(destinos, [584]);
  ui.botao('Desistir').props.onPress();
  ui.renderizar();
  assert.equal(campo(rotulo), undefined);
});

test('Campo preserva callbacks de foco, blur, layout e Enter, inclusive com erro', () => {
  const ui = componentes({});
  const chamadas = [];
  const evento = { nativeEvent: {} };
  ui.abrir('ui/entrada.tsx', {
    exportado: 'Campo', rotulo: 'Nome', erro: 'Nome repetido', autoFocus: true, submitBehavior: 'submit',
    onFocus: (e) => chamadas.push(['foco', e]), onBlur: (e) => chamadas.push(['blur', e]),
    onLayout: (e) => chamadas.push(['layout', e]), onSubmitEditing: (e) => chamadas.push(['enter', e]),
  });
  const campo = ui.campo().props;
  assert.equal(campo.accessibilityHint, 'Nome repetido');
  assert.equal(campo.autoFocus, true);
  assert.equal(campo.submitBehavior, 'submit');
  campo.onFocus(evento);
  campo.onLayout(evento);
  campo.onSubmitEditing(evento);
  campo.onBlur(evento);
  assert.deepEqual(chamadas, [['foco', evento], ['layout', evento], ['enter', evento], ['blur', evento]]);
});

test('busca sem rodapé mantém valor e usa o redimensionamento do Android sem somar padding', () => {
  const { ui, scroll, area, campo, destinos, medirCampo } = prepararTela({
    arquivo: 'app/(abas)/grupos/historico.tsx', plataforma: 'android',
  });
  medirCampo('Buscar', { y: 290, altura: 76 });
  campo('Buscar').props.onFocus({});
  campo('Buscar').props.onChangeText('Sessão de teste');
  ui.renderizar();
  ui.emitirTeclado('keyboardDidShow', quadro(480));
  ui.avancarQuadro();
  scroll().props.onLayout(disposicao(320));
  ui.avancarQuadro();
  assert.deepEqual(destinos, [46]);
  assert.equal(area().props.style[1].paddingBottom, 0);
  ui.emitirTeclado('keyboardDidHide');
  ui.avancarQuadro();
  scroll().props.onLayout(disposicao(640));
  ui.avancarQuadro();
  assert.equal(campo('Buscar').props.value, 'Sessão de teste');
  assert.deepEqual(destinos, [46]);
});
