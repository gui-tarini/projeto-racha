import type { RateioDespesa } from './modelos.ts';
import { ratearIgualmente } from './rateio-igualitario.ts';
import type { ParcelaRateio } from './rateio-igualitario.ts';
import { ratearPorPercentual } from './rateio-percentual.ts';
import type { ParticipantePercentual } from './rateio-percentual.ts';

function lerParticipantePercentual(valor: unknown): ParticipantePercentual {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError('Participante percentual inválido.');
  }
  const dado = valor as Record<string, unknown>;
  if (typeof dado.participanteId !== 'string' || typeof dado.percentualPontosBase !== 'number') {
    throw new TypeError('Informe ID e percentual em pontos-base numéricos.');
  }
  return Object.freeze({
    participanteId: dado.participanteId,
    percentualPontosBase: dado.percentualPontosBase,
  });
}

/**
 * Seleciona o motor e copia a configuração confirmada, sem alterar entradas.
 * Somente a ausência de rateio representa o contrato igualitário antigo.
 * Configurações explícitas inválidas nunca são convertidas para igualitário.
 * Usado no registro, na conferência financeira e na leitura do JSON local.
 */
export function calcularRateioDespesa(
  totalCentavos: number,
  consumidoresIds: readonly string[],
  valor: unknown,
): { rateio: RateioDespesa; parcelas: readonly Readonly<ParcelaRateio>[] } {
  if (valor === undefined) {
    return {
      rateio: Object.freeze({ modalidade: 'igualitario' }),
      parcelas: ratearIgualmente(totalCentavos, consumidoresIds),
    };
  }
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError('A configuração de rateio deve ser um objeto.');
  }
  const dado = valor as Record<string, unknown>;
  if (dado.modalidade === 'igualitario') {
    if ('participantes' in dado) {
      throw new Error('Rateio igualitário não deve informar pesos percentuais.');
    }
    return {
      rateio: Object.freeze({ modalidade: 'igualitario' }),
      parcelas: ratearIgualmente(totalCentavos, consumidoresIds),
    };
  }
  if (dado.modalidade !== 'percentual') {
    throw new Error('Modalidade de rateio desconhecida.');
  }
  if (!Array.isArray(dado.participantes)) {
    throw new TypeError('O rateio percentual deve informar uma lista de participantes com pesos.');
  }
  const participantes = Object.freeze(dado.participantes.map(lerParticipantePercentual));
  // O motor mantém a validação de IDs, pesos, soma de 100% e centavos seguros.
  const parcelas = ratearPorPercentual(totalCentavos, participantes);
  if (!Array.isArray(consumidoresIds) || consumidoresIds.length !== parcelas.length
    || parcelas.some((parcela, indice) => parcela.participanteId !== consumidoresIds[indice])) {
    throw new Error('Os participantes percentuais devem coincidir com os consumidores, na mesma ordem.');
  }
  return { rateio: Object.freeze({ modalidade: 'percentual', participantes }), parcelas };
}
