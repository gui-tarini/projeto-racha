import { Platform, StyleSheet } from 'react-native';

import { comanda } from '@/constants/comanda';
import { color, layout, radius, space, touchTarget, typography } from '@/constants/racha';

/**
 * Ponto único de estilo da interface. Os tokens da marca continuam em
 * `constants/` (testados no Node); aqui só entram as escolhas de tela.
 */
export { color, comanda, layout, radius, space, touchTarget, typography };

const familia = Platform.select({
  ios: { serif: 'Georgia-Italic', mono: 'Menlo' },
  default: { serif: 'serif', mono: 'monospace' },
});

/** Alvo de toque confortável usado em toda a interface (acima dos 44 do iOS). */
export const ALVO = Math.max(touchTarget, 48);

/** Fonte ampliada do iOS: valores e títulos grandes crescem, mas com teto. */
export const ESCALA_MAXIMA = { destaque: 1.4, titulo: 1.6, texto: 2.4 } as const;

export const fonte = StyleSheet.create({
  titulo: { ...typography.title, color: color.ink },
  editorial: { fontSize: 34, lineHeight: 40, fontWeight: '400', fontStyle: 'italic', fontFamily: familia.serif, color: color.ink },
  editorialLinha: { fontSize: 21, lineHeight: 27, fontWeight: '400', fontStyle: 'italic', fontFamily: familia.serif, color: color.ink },
  secao: { ...typography.section, color: color.ink },
  corpo: { ...typography.body, color: color.ink },
  apoio: { ...typography.body, color: color.muted },
  rotulo: { ...typography.label, color: color.ink },
  meta: { ...typography.meta, color: color.muted },
  folio: { fontSize: 12, lineHeight: 16, fontWeight: '700', fontFamily: familia.mono, letterSpacing: 0.6, color: color.action },
});
