/**
 * Regra do gesto de rasgar a comanda, separada da tela para testar no Node.
 * Vale para os dois lados: a aba fica na borda direita, onde quase não sobra
 * espaço para puxar só para a direita.
 */

/** Distância, em pontos, que enche a barra. A aba não passa daqui. */
export const DISTANCIA_RASGO = 140;

/** 0 = parada, 1 = barra cheia. */
export function progressoDoRasgo(translacaoX: number): number {
  return Math.min(1, Math.abs(translacaoX) / DISTANCIA_RASGO);
}

/** A partir da metade, soltar confirma o encerramento. */
export function rasgou(translacaoX: number): boolean {
  return progressoDoRasgo(translacaoX) >= 0.5;
}
