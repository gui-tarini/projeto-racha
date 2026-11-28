import type { ParcelaRateio } from './rateio-igualitario.ts';

export type ParticipantePercentual = Readonly<{
  participanteId: string;
  /** Inteiro entre 0 e 10000: 1250 representa 12,50%. */
  percentualPontosBase: number;
}>;

const TOTAL_PONTOS_BASE = 10000;

function validarEntradas(
  totalCentavos: number,
  participantes: readonly ParticipantePercentual[],
): void {
  if (!Number.isSafeInteger(totalCentavos) || totalCentavos < 0) {
    throw new RangeError('O total deve ser um inteiro seguro não negativo em centavos.');
  }
  if (!Array.isArray(participantes)) {
    throw new TypeError('Os participantes devem ser uma lista de IDs com percentuais em pontos-base.');
  }
  if (participantes.length === 0) {
    throw new RangeError('É necessário ao menos um participante.');
  }

  const idsEncontrados = new Set<string>();
  let somaPontosBase = 0;
  for (const participante of participantes) {
    if (participante === null || typeof participante !== 'object' || Array.isArray(participante)) {
      throw new TypeError('Cada participante deve ser um objeto com ID e percentual em pontos-base.');
    }
    const { participanteId, percentualPontosBase } = participante;
    if (typeof participanteId !== 'string' || participanteId.trim().length === 0) {
      throw new TypeError('Cada participante deve ter um ID de texto não vazio.');
    }
    if (idsEncontrados.has(participanteId)) {
      throw new Error('Os IDs dos participantes não podem se repetir.');
    }
    if (!Number.isSafeInteger(percentualPontosBase)
      || percentualPontosBase < 0 || percentualPontosBase > TOTAL_PONTOS_BASE) {
      throw new RangeError('Cada percentual deve ser um inteiro entre 0 e 10000 pontos-base.');
    }
    idsEncontrados.add(participanteId);
    somaPontosBase += percentualPontosBase;
  }
  if (somaPontosBase !== TOTAL_PONTOS_BASE) {
    throw new RangeError('A soma dos percentuais deve ser exatamente 10000 pontos-base (100%).');
  }
}

/**
 * Divide um total de 0 a Number.MAX_SAFE_INTEGER centavos por pontos-base.
 * Exige lista não vazia, IDs únicos e não vazios e percentuais inteiros de
 * 0 a 10000 cuja soma seja 10000, inclusive quando o total for zero.
 * Usa maiores restos: após os pisos, cada centavo restante vai ao maior resto;
 * empates seguem a ordem de entrada. Participantes com 0% recebem zero.
 * Retorna novas parcelas congeladas na ordem recebida, conservando o total.
 * Não altera as entradas. Formatos inválidos lançam TypeError; total e
 * percentuais inválidos ou lista vazia, RangeError; IDs duplicados, Error.
 */
export function ratearPorPercentual(
  totalCentavos: number,
  participantes: readonly ParticipantePercentual[],
): readonly Readonly<ParcelaRateio>[] {
  validarEntradas(totalCentavos, participantes);

  const totalExato = BigInt(totalCentavos);
  const divisor = BigInt(TOTAL_PONTOS_BASE);
  let somaPisos = 0n;
  const calculos = participantes.map(({ participanteId, percentualPontosBase }, indice) => {
    // O produto pode exceder os inteiros seguros de number, mesmo com total válido.
    const produto = totalExato * BigInt(percentualPontosBase);
    const piso = produto / divisor;
    somaPisos += piso;
    return { participanteId, indice, valorCentavos: Number(piso), resto: produto % divisor };
  });

  // A soma dos pesos é 100%: falta um número inteiro de centavos menor que a
  // quantidade de participantes. Cada um recebe no máximo um centavo adicional.
  const centavosRestantes = Number(totalExato - somaPisos);
  if (centavosRestantes > 0) {
    const porMaiorResto = [...calculos].sort((a, b) => {
      if (a.resto > b.resto) return -1;
      if (a.resto < b.resto) return 1;
      return a.indice - b.indice;
    });
    for (let indice = 0; indice < centavosRestantes; indice++) {
      porMaiorResto[indice].valorCentavos += 1;
    }
  }

  // A ordenação auxiliar compartilha apenas os cálculos locais; a saída segue
  // a entrada. Cada parcela cabe em number porque nunca ultrapassa o total.
  return Object.freeze(calculos.map(({ participanteId, valorCentavos }) => Object.freeze({
    participanteId,
    valorCentavos,
  })));
}
