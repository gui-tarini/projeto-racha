// A extensão `.ts` permite que o Node importe estes tokens direto nos testes.
import { color } from './racha.ts';

/**
 * Tokens da estética "comanda de mesa": o recibo que organiza qualquer rolê
 * (bar, churrasco, praia, viagem), sem prender o visual a um cenário.
 * Reaproveita a paleta de `racha.ts`; aqui ficam só as medidas do recibo
 * (manual v2.0). Este arquivo não pode importar React Native.
 */
export const comanda = {
  /** Largura de cada dente da borda serrilhada. */
  serrilhado: { dente: 12 },
  /** Linha tracejada 4/4 que separa o total das partes. */
  picotado: { traco: 4, vao: 4 },
  /** Deslocamento tinta de 2 × 3, sem desfoque, reservado ao papel do recibo. */
  sombra: { boxShadow: `2px 3px 0px ${color.ink}` },
  /** Alvo de toque dos controles da comanda (manual v2.0, p. 10). */
  alvoMinimo: 48,
  /** Limites de movimento do manual: pressão até 90 ms e expansão até 160 ms. */
  movimento: { pressaoMs: 90, expansaoMs: 160 },
  /** Acentos usados em rodízio nos avatares. */
  avatares: [color.highlight, color.lilac, color.peach] as const,
} as const;

/** Cor de avatar estável para o mesmo nome, em qualquer tela. */
export function corAvatar(nome: string): string {
  const soma = [...nome.trim()].reduce((total, letra) => total + letra.codePointAt(0)!, 0);
  return comanda.avatares[soma % comanda.avatares.length];
}

/** Letras usadas no avatar (ex.: "Gui" → "GU", ou "G" com limite 1). */
export function iniciais(nome: string, limite = 2): string {
  const letras = Array.from(nome.trim().normalize('NFC').toUpperCase());
  return letras.slice(0, limite).join('');
}
