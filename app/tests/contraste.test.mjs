import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

import { color, layout, paletaAvatarGrupo, touchTarget } from '../src/constants/racha.ts';

function luminancia(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((parte) => {
    const canal = parseInt(parte, 16) / 255;
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

test('logo preserva proporção, largura mínima e proteção previstas no manual v1.0', () => {
  const png = readFileSync(new URL('../assets/images/racha-logo.png', import.meta.url));
  const largura = png.readUInt32BE(16);
  const altura = png.readUInt32BE(20);
  assert.equal(layout.logoAspectRatio, largura / altura);
  assert.ok(layout.logoMinWidth >= 120);
  assert.ok(layout.logoWidth >= layout.logoMinWidth);
  // A altura total do logo é um limite superior conservador para a altura da notinha.
  assert.ok(layout.logoClearSpace >= (layout.logoWidth / layout.logoAspectRatio) / 4);
  assert.ok(touchTarget >= 48);
});

test('ícones do app usam o PNG oficial quadrado de 1024 px, inclusive no Android', () => {
  const configuracao = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const icone = './assets/images/racha-icon.png';
  assert.equal(configuracao.icon, icone);
  assert.equal(configuracao.ios.icon, icone);
  assert.equal(configuracao.android.adaptiveIcon.foregroundImage, icone);
  assert.equal(configuracao.android.adaptiveIcon.backgroundColor, color.action);
  const png = readFileSync(new URL('../assets/images/racha-icon.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
});

function contraste(frente, fundo) {
  const a = luminancia(frente);
  const b = luminancia(fundo);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const [frente, fundo] of [
  ['surface', 'action'], ['ink', 'background'], ['muted', 'surface'],
  ['muted', 'background'], ['positive', 'positiveBackground'],
  ['negative', 'negativeBackground'], ['action', 'selected'], ['ink', 'highlight'],
  // Iniciais nos avatares e textos dos chips de pessoa.
  ['ink', 'lilac'], ['ink', 'peach'], ['ink', 'selected'], ['muted', 'selected'],
  // Rótulo lima no cartão violeta de sessão aberta.
  ['highlight', 'action'],
  // Saldos e rótulos direto sobre o papel e o creme, sem caixa colorida.
  ['positive', 'surface'], ['negative', 'surface'], ['action', 'background'],
  // Botão de fechar a conta (texto claro sobre vinho) e meta sobre papel no card violeta.
  ['surface', 'negative'], ['surface', 'ink'], ['positive', 'background'], ['negative', 'background'],
  // Cartão pêssego do Início e palavra lilás no canhoto violeta.
  ['ink', 'peach'], ['lilac', 'action'],
]) {
  test(`texto ${frente} sobre ${fundo} tem contraste de pelo menos 4,5:1`, () => {
    const razao = contraste(color[frente], color[fundo]);
    assert.ok(razao >= 4.5, `${frente}/${fundo}: ${razao.toFixed(2)}:1`);
  });
}

for (const fundo of ['surface', 'background', 'selected']) {
  test(`contorno de controle sobre ${fundo} tem contraste de pelo menos 3:1`, () => {
    const razao = contraste(color.outline, color[fundo]);
    assert.ok(razao >= 3, `outline/${fundo}: ${razao.toFixed(2)}:1`);
  });
}

test('todos os avatares de grupos têm contraste de pelo menos 4,5:1', () => {
  for (const { texto, fundo } of paletaAvatarGrupo) {
    const razao = contraste(texto, fundo);
    assert.ok(razao >= 4.5, `${texto}/${fundo}: ${razao.toFixed(2)}:1`);
  }
  assert.ok(contraste(color.muted, color.surface) >= 4.5);
});
