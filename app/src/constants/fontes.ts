import { Platform } from 'react-native';

/**
 * Estilos que dependem da plataforma. Ficam separados de `racha.ts` para que os
 * tokens puros possam ser importados pelos testes em Node, sem React Native.
 *
 * iOS usa Georgia itálica e Menlo; Android usa serif itálica e monospace — sem embutir fontes.
 */
const familia = Platform.select({
  ios: { serifItalico: 'Georgia-Italic', mono: 'Menlo' },
  default: { serifItalico: 'serif', mono: 'monospace' },
});

export const tipografiaComanda = {
  /** Nome editorial em itálico: o nome da sessão ou da despesa no recibo. */
  nomeEditorial: { fontSize: 34, lineHeight: 39, fontWeight: '400', fontStyle: 'italic', fontFamily: familia.serifItalico },
  /** Nome editorial menor, para linhas de lista e recibos. */
  nomeLista: { fontSize: 24, lineHeight: 29, fontWeight: '400', fontStyle: 'italic', fontFamily: familia.serifItalico },
  /** Fólio monoespaçado em caixa alta: só no rótulo do total da tela. */
  rotuloMono: { fontSize: 12, lineHeight: 16, fontWeight: '700', fontFamily: familia.mono, letterSpacing: 0.5 },
} as const;
