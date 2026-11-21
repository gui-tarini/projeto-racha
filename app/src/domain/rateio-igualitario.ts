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
