import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

import { color, radius, space, typography } from '../src/constants/racha.ts';

const require = createRequire(import.meta.url);

// Executa o componente real com as APIs nativas substituídas: sem instalar um
// renderer ou simular que isso valida o layout/VoiceOver no iPhone.
function carregarBotao(semMovimento = false) {
  const teclado = [];
  const mod = { exports: {} };
  const codigo = ts.transpileModule(readFileSync(new URL('../src/ui/acao.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  }).outputText;
  runInNewContext(codigo, {
    exports: mod.exports,
    require: (nome) => {
      if (nome === 'react-native') return {
        Pressable: 'Pressable', Text: 'Text', View: 'View', ActivityIndicator: 'ActivityIndicator',
        Keyboard: { dismiss: () => teclado.push('fechou') }, StyleSheet: { create: (valor) => valor },
      };
      if (nome === 'react-native-reanimated') return { useReducedMotion: () => semMovimento };
      if (nome === '@/ui/tema') return { color, radius, space, typography, ALVO: 48, ESCALA_MAXIMA: { texto: 2.4 } };
      return require(nome);
    },
  });
  return { Botao: mod.exports.Botao, teclado };
}

test('botão preserva ícone, seleção acessível e ação com o teclado fechado', () => {
  const { Botao, teclado } = carregarBotao();
  const icone = { id: 'icone' };
  const botao = Botao({ titulo: 'Leve', selecionado: true, icone, onPress: () => teclado.push('acao') });
  assert.equal(botao.props.accessibilityRole, 'button');
  assert.equal(botao.props.accessibilityState.selected, true);
  assert.equal(botao.props.accessibilityState.disabled, false);
  assert.equal(botao.props.children.includes(icone), true);
  botao.props.onPress();
  assert.deepEqual(teclado, ['fechou', 'acao']);
  assert.equal(Botao({ titulo: 'Exato', selecionado: false }).props.accessibilityState.selected, false);
});

test('carregamento preserva seleção, bloqueia o botão e substitui o ícone, inclusive com movimento reduzido', () => {
  for (const semMovimento of [false, true]) {
    const { Botao } = carregarBotao(semMovimento);
    const icone = { id: 'icone' };
    const botao = Botao({ titulo: 'Enviar', icone, selecionado: true, carregando: true, tituloCarregando: 'Abrindo…' });
    assert.equal(botao.props.disabled, true);
    assert.equal(botao.props.accessibilityState.busy, true);
    assert.equal(botao.props.accessibilityState.selected, true);
    assert.equal(botao.props.accessibilityLabel, 'Abrindo…');
    assert.equal(botao.props.children.includes(icone), false);
    assert.equal(Boolean(botao.props.children[0]), !semMovimento);
  }
});

test('botões existentes continuam aceitando ícone sem exigir seleção', () => {
  const { Botao } = carregarBotao();
  const icone = { id: 'icone' };
  const botao = Botao({ titulo: 'Salvar', icone, desabilitado: true });
  assert.equal(botao.props.disabled, true);
  assert.equal(botao.props.accessibilityState.selected, undefined);
  assert.equal(botao.props.children.includes(icone), true);
});
