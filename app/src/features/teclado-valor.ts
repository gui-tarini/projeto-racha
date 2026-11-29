/**
 * Teclado de valor no estilo maquininha: cada dígito entra pela direita, já em
 * centavos. "1", "2", "5", "0" → R$ 12,50. Só aritmética de inteiros, sem
 * vírgula para interpretar e sem float. Sem React, para testar no Node.
 */
export type Tecla = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | 'apagar' | 'limpar';

/** 11 dígitos: até R$ 999.999.999,99, bem abaixo do limite de inteiro seguro. */
export const MAXIMO_DIGITOS = 11;

/** Aplica uma tecla e devolve o novo valor; tecla que estouraria o limite é ignorada. */
export function digitarValor(centavos: number, tecla: Tecla, maximoCentavos = 10 ** MAXIMO_DIGITOS - 1): number {
  if (!Number.isSafeInteger(centavos) || centavos < 0) throw new RangeError('Valor atual inválido.');
  if (tecla === 'limpar') return 0;
  if (tecla === 'apagar') return Math.floor(centavos / 10);
  const candidato = centavos * 10 ** tecla.length + Number(tecla);
  return Number.isSafeInteger(candidato) && candidato <= maximoCentavos ? candidato : centavos;
}

/** Rótulo falado de cada tecla. */
export function rotuloTecla(tecla: Tecla): string {
  if (tecla === 'apagar') return 'Apagar último dígito';
  if (tecla === 'limpar') return 'Zerar valor';
  if (tecla === '00') return 'Dois zeros';
  return tecla;
}
