import type { SugestaoTransferencia } from './modelos.ts';
import { validarTexto } from './validacoes.ts';

export type ModalidadeAcertoFlexivel = 'exato' | 'leve';

export type SugestaoPagamentoFlexivel = Readonly<{
  grupoId: string;
  deParticipanteId: string;
  paraParticipanteId: string;
  valorExatoCentavos: number;
  valorRecomendadoCentavos: number;
  /** Quanto faltaria se apenas o valor recomendado fosse pago. */
  diferencaPendenteCentavos: number;
  /** Quanto a proposta excede a dívida exata; não é pagamento nem crédito confirmado. */
  excedenteSugeridoCentavos: number;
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
 * Cria propostas sem modificar os acertos exatos, saldos ou parcelas.
 * Exato (padrão): recomendado = devido. Leve: arredonda ao real mais próximo;
 * de 50 centavos para cima, sobe. Não recomenda zero para dívida positiva
 * e evita overflow no limite de Number.MAX_SAFE_INTEGER.
 * A diferença é desmembrada em pendência ou excedente, nunca em saldo negativo.
 * Não registra pagamentos, quitações, crédito, nem perdão.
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
  for (const sugestao of sugestoesExatas) validarSugestao(sugestao);

  return Object.freeze(sugestoesExatas.map((sugestao) => {
    const valorExatoCentavos = sugestao.valorCentavos;
    let valorRecomendadoCentavos = valorExatoCentavos;
    if (modalidade === 'leve') {
      const resto = valorExatoCentavos % CENTAVOS_POR_REAL;
      if (resto > 0 && resto < 50) {
        const candidato = valorExatoCentavos - resto;
        if (candidato > 0) valorRecomendadoCentavos = candidato;
      } else if (resto >= 50) {
        const acrescimo = CENTAVOS_POR_REAL - resto;
        // Uma sugestão jamais pode sair da faixa dos inteiros seguros.
        if (valorExatoCentavos <= Number.MAX_SAFE_INTEGER - acrescimo) {
          valorRecomendadoCentavos = valorExatoCentavos + acrescimo;
        }
      }
    }
    return Object.freeze({
      grupoId: sugestao.grupoId,
      deParticipanteId: sugestao.deParticipanteId,
      paraParticipanteId: sugestao.paraParticipanteId,
      valorExatoCentavos,
      valorRecomendadoCentavos,
      diferencaPendenteCentavos: Math.max(0, valorExatoCentavos - valorRecomendadoCentavos),
      excedenteSugeridoCentavos: Math.max(0, valorRecomendadoCentavos - valorExatoCentavos),
      modalidade,
    });
  }));
}
