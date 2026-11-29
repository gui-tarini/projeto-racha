export type ParcelaRateio = {
  participanteId: string;
  valorCentavos: number;
};

/**
 * Divide um total em centavos sem alterar a lista de participantes.
 * Os primeiros IDs da lista recebem os centavos restantes, um por pessoa.
 */
export function ratearIgualmente(
  totalCentavos: number,
  participantesIds: readonly string[],
): ParcelaRateio[] {
  if (!Number.isSafeInteger(totalCentavos) || totalCentavos < 0) {
    throw new RangeError('O total deve ser um inteiro seguro não negativo em centavos.');
  }

  if (!Array.isArray(participantesIds)) {
    throw new TypeError('Os participantes devem ser uma lista de IDs.');
  }

  if (participantesIds.length === 0) {
    throw new RangeError('É necessário ao menos um participante.');
  }

  const idsEncontrados = new Set<string>();

  for (const participanteId of participantesIds) {
    if (typeof participanteId !== 'string' || participanteId.trim().length === 0) {
      throw new TypeError('Cada participante deve ter um ID de texto não vazio.');
    }

    if (idsEncontrados.has(participanteId)) {
      throw new Error('Os IDs dos participantes não podem se repetir.');
    }

    idsEncontrados.add(participanteId);
  }

  const quantidade = participantesIds.length;
  const resto = totalCentavos % quantidade;
  // Retirar o resto permite dividir sem gerar frações de centavo.
  const parcelaBase = (totalCentavos - resto) / quantidade;

  return participantesIds.map((participanteId, indice) => ({
    participanteId,
    valorCentavos: parcelaBase + (indice < resto ? 1 : 0),
  }));
}

/** Limite de acompanhantes por pessoa; evita erro de digitação virar centenas de cotas. */
export const MAXIMO_ACOMPANHANTES = 20;

export function validarAcompanhantes(quantidade: number): void {
  if (!Number.isInteger(quantidade) || quantidade < 0 || quantidade > MAXIMO_ACOMPANHANTES) {
    throw new RangeError(`Acompanhantes devem ser um inteiro de 0 a ${MAXIMO_ACOMPANHANTES}.`);
  }
}

/**
 * Divide por cotas (pessoa + acompanhantes) e devolve uma parcela por pessoa.
 * Cada cota vale o mesmo; os centavos restantes seguem a ordem dos
 * consumidores, no máximo um por cota.
 */
export function ratearPorCotas(
  totalCentavos: number,
  participantesIds: readonly string[],
  cotas: readonly number[] = participantesIds.map(() => 1),
): ParcelaRateio[] {
  // Reaproveita as validações de total e de lista do rateio igualitário.
  ratearIgualmente(totalCentavos, participantesIds);
  if (!Array.isArray(cotas) || cotas.length !== participantesIds.length) {
    throw new RangeError('Informe as cotas de cada consumidor.');
  }
  for (const quantidade of cotas) {
    if (typeof quantidade !== 'number') throw new RangeError('Cota inválida.');
    validarAcompanhantes(quantidade - 1);
  }
  const totalCotas = cotas.reduce((soma, quantidade) => soma + quantidade, 0);
  let resto = totalCentavos % totalCotas;
  const porCota = (totalCentavos - resto) / totalCotas;
  return participantesIds.map((participanteId, indice) => {
    const extra = Math.min(resto, cotas[indice]);
    resto -= extra;
    return { participanteId, valorCentavos: porCota * cotas[indice] + extra };
  });
}
