// Tokens puros: não importe React Native aqui (os testes em Node leem este arquivo).
export const color = {
  action: '#3022D8',
  highlight: '#E7FA70',
  background: '#F6F4EC',
  ink: '#18153C',
  surface: '#FFFFFF',
  muted: '#595571',
  border: '#D8D4E4',
  selected: '#EDEAFF',
  positive: '#176343',
  positiveBackground: '#E3F6EB',
  negative: '#941D45',
  negativeBackground: '#FCE9EF',
  /** Delimita controles interativos (contraste mínimo de 3:1 sobre `surface`/`background`). */
  outline: '#766F87',
  /** Fundo de avatar e gravuras. */
  lilac: '#BEB6FF',
  /** Fundo de avatar e contexto. */
  peach: '#FFD7C2',
};

/** Acentos de identificação dos grupos, independentes dos estados de saldo. */
export const paletaAvatarGrupo = [
  { fundo: color.lilac, texto: color.ink },
  { fundo: '#C6E8E1', texto: color.ink },
  { fundo: color.peach, texto: color.ink },
  { fundo: '#C8DCF4', texto: color.ink },
  { fundo: '#F0C9DB', texto: color.ink },
] as const;

export function coresDoAvatarGrupo(id: string) {
  // FNV-1a de 32 bits. O ID persiste e independe do nome e da ordem da lista.
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return paletaAvatarGrupo[(hash >>> 0) % paletaAvatarGrupo.length];
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, margin: 20, xl: 24, xxl: 32 };
export const radius = { field: 12, button: 14, card: 18, receipt: 8 };
export const touchTarget = 48;

export const layout = {
  contentMaxWidth: 680,
  logoWidth: 136,
  logoMinWidth: 120,
  logoClearSpace: space.sm,
  logoAspectRatio: 1224 / 270,
};

export const typography = {
  /** Valor principal da tela (manual v2.0, p. 5). */
  hero: { fontSize: 46, lineHeight: 50, fontWeight: '800', fontVariant: ['tabular-nums'] as 'tabular-nums'[] },
  title: { fontSize: 38, lineHeight: 42, fontWeight: '800' },
  section: { fontSize: 22, lineHeight: 27, fontWeight: '700' },
  /** Valor em uma linha de lista ou recibo. */
  row: { fontSize: 17, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] as 'tabular-nums'[] },
  amount: { fontSize: 32, lineHeight: 38, fontWeight: '700', fontVariant: ['tabular-nums'] as 'tabular-nums'[] },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;
