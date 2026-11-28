import type { SugestaoTransferencia } from './modelos.ts';
import { validarTexto } from './validacoes.ts';

export type ModalidadeAcertoFlexivel = 'exato' | 'leve';

export type SugestaoPagamentoFlexivel = Readonly<{
  grupoId: string;
  deParticipanteId: string;
  paraParticipanteId: string;
  valorExatoCentavos: number;
  valorRecomendadoCentavos: number;
  /** Quanto ainda faltaria se somente o valor recomendado fosse pago. */
  diferencaPendenteCentavos: number;
  modalidade: ModalidadeAcertoFlexivel;
}>;

const CENTAVOS_POR_REAL = 100;

function validarSugestao(sugestao: SugestaoTransferencia): void {
  if (sugestao === null || typeof sugestao !== 'object' || Array.isArray(sugestao)) {
    throw new TypeError('Cada sugestão deve ser um objeto de transferência.');
  }
  validarTexto(sugestao.grupoId, 'ID do grupo');
  validarTexto(sugestao.deParticipanteId, 'ID do participante de origem');
  validarTexto(sugestao.paraParticipanteId, 'ID do participante de destino');
  if (sugestao.deParticipanteId === sugestao.paraParticipanteId) {
    throw new Error('Uma transferência deve ter participantes de origem e destino distintos.');
  }
  if (!Number.isSafeInteger(sugestao.valorCentavos) || sugestao.valorCentavos <= 0) {
    throw new RangeError('O valor exato deve ser um inteiro seguro positivo em centavos.');
  }
}

/**
 * Cria propostas a partir dos acertos exatos, preservando ordem e referências
 * de grupo/origem/destino. Não modifica a entrada, saldos ou parcelas.
 * Exato (padrão): recomendado = exato, diferença = zero.
 * Leve: retira os centavos pelo resto da divisão por 100 (diferença de 0 a 99).
 * Se isso produziria zero, mantém o valor exato da dívida positiva.
 * A modalidade indica o modo solicitado, inclusive quando a diferença é zero.
 * Retorna novos objetos e array congelados; lista vazia resulta em lista vazia.
 * Não registra pagamento, não quita nem perdoa a diferença informada.
 */
export function sugerirPagamentosFlexiveis(
  sugestoesExatas: readonly SugestaoTransferencia[],
  modalidade: ModalidadeAcertoFlexivel = 'exato',
): readonly SugestaoPagamentoFlexivel[] {
  if (modalidade !== 'exato' && modalidade !== 'leve') {
    throw new RangeError('A modalidade deve ser exato ou leve.');
  }
  if (!Array.isArray(sugestoesExatas)) {
    throw new TypeError('As sugestões exatas devem ser uma lista de transferências.');
  }
  // for...of também verifica posições vazias, que map sozinho ignoraria.
  for (const sugestao of sugestoesExatas) validarSugestao(sugestao);

  return Object.freeze(sugestoesExatas.map((sugestao) => {
    const valorExatoCentavos = sugestao.valorCentavos;
    let valorRecomendadoCentavos = valorExatoCentavos;
    if (modalidade === 'leve' && valorExatoCentavos >= CENTAVOS_POR_REAL) {
      const centavosResiduais = valorExatoCentavos % CENTAVOS_POR_REAL;
      valorRecomendadoCentavos = valorExatoCentavos - centavosResiduais;
    }
    return Object.freeze({
      grupoId: sugestao.grupoId,
      deParticipanteId: sugestao.deParticipanteId,
      paraParticipanteId: sugestao.paraParticipanteId,
      valorExatoCentavos,
      valorRecomendadoCentavos,
      diferencaPendenteCentavos: valorExatoCentavos - valorRecomendadoCentavos,
      modalidade,
    });
  }));
}
