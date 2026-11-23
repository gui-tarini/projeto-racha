export function validarTexto(valor: string, campo: string): void {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${campo} deve ser texto não vazio.`);
  }
}

/** Exige ISO 8601 com segundos e fuso explícito; devolve UTC normalizado. */
export function normalizarInstante(valor: string): string {
  if (typeof valor !== 'string') {
    throw new TypeError('O instante deve ser texto ISO com fuso.');
  }
  const partes = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(valor);
  if (!partes) {
    throw new RangeError('Informe um instante ISO completo com segundos e fuso.');
  }
  const [, dia, hora, fracao = '', fuso] = partes;
  const milissegundos = fracao ? fracao.padEnd(4, '0') : '.000';
  const local = `${dia}T${hora}${milissegundos}Z`;
  // Date.parse sozinho normaliza datas impossíveis, como 30 de fevereiro.
  const localMs = Date.parse(local);
  const instanteMs = Date.parse(valor);
  if (!Number.isFinite(localMs) || !Number.isFinite(instanteMs)
    || new Date(localMs).toISOString() !== local) {
    throw new RangeError('Instante inválido.');
  }
  if (fuso !== 'Z') {
    const horas = Number(fuso.slice(1, 3));
    const minutos = Number(fuso.slice(4, 6));
    if (horas > 23 || minutos > 59) throw new RangeError('Fuso inválido.');
  }
  const normalizado = new Date(instanteMs).toISOString();
  if (normalizado.length !== 24) throw new RangeError('Instante fora dos anos de quatro dígitos.');
  return normalizado;
}

/** Nunca permite que somas acumuladas saiam da faixa exata de number. */
export function somarCentavos(a: number, b: number): number {
  const resultado = a + b;
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)
    || !Number.isSafeInteger(resultado)) {
    throw new RangeError('O valor acumulado excede os centavos inteiros seguros.');
  }
  return resultado;
}
