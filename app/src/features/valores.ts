/** Converte a representação textual, sem parseFloat nem multiplicar reais fracionários. */
export function reaisParaCentavos(entrada: string): number {
  const partes = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(entrada.trim());
  if (!partes) throw new Error('Digite um valor como 100 ou 100,50, sem separador de milhares.');
  const digitos = `${partes[1]}${(partes[2] ?? '').padEnd(2, '0')}`;
  const centavos = Number(digitos);
  if (!Number.isSafeInteger(centavos)) throw new Error('O valor excede o limite permitido.');
  return centavos;
}

export function formatarCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) throw new Error('Valor em centavos inválido.');
  const digitos = Math.abs(centavos).toString().padStart(3, '0');
  const reais = digitos.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fracao = digitos.slice(-2);
  return `${centavos < 0 ? '−' : ''}R$ ${reais},${fracao}`;
}

export function formatarInstante(instante: string): string {
  return new Date(instante).toLocaleString('pt-BR');
}

/** Fonte do campo de valor: diminui em valores longos para os dígitos caberem. */
export function tamanhoFonteValor(texto: string): number {
  if (texto.length <= 8) return 44;
  if (texto.length <= 11) return 34;
  return 26;
}

/**
 * Fonte do valor em destaque (total do rolê, teclado), escolhida pelo tamanho
 * do texto já formatado: o valor cabe inteiro antes de qualquer ajuste fino.
 */
export function tamanhoValorDestaque(texto: string): number {
  if (texto.length <= 9) return 46;
  if (texto.length <= 12) return 40;
  if (texto.length <= 15) return 32;
  return 28;
}

/** "R$ 1.234,56" com espaço que não quebra: o valor nunca se divide entre linhas. */
export function valorInteiro(centavos: number): string {
  return formatarCentavos(centavos).replace(' ', ' ');
}
