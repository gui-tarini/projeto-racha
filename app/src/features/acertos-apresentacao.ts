import { calcularSaldosPendentes, consultarOperacoesAcerto, LIMITE_PERDAO_CENTAVOS, saldoTransferivelEntre } from '../domain/acertos.ts';
import type { DadosEventoAcerto, HistoricoAcertos, OperacaoAcerto, SaldoPendenteParticipante } from '../domain/modelos-acertos.ts';
import type { Grupo, SugestaoTransferencia } from '../domain/modelos.ts';
import { sugerirAcertosOtimizados, type EstrategiaOtimizacao } from '../domain/otimizacao-transferencias.ts';
import { sugerirPagamentosFlexiveis, type ModalidadeAcertoFlexivel } from '../domain/acerto-flexivel.ts';
import { contaDaGalera, type AcertoFlexivelExibicao } from './comanda.ts';
import type { MeuPainel } from './quem-sou.ts';
import { formatarCentavos, reaisParaCentavos } from './valores.ts';

/** Diferença apenas para projeção visual. Os acertos seguem separados por grupo. */
export function saldoLiquidoPrevisto({ teDevemCentavos, voceDeveCentavos }:
  Pick<MeuPainel, 'teDevemCentavos' | 'voceDeveCentavos'>): number {
  return teDevemCentavos - voceDeveCentavos;
}

export type EstadoFinanceiro = 'Pendente' | 'Aguardando confirmação' | 'Parcialmente pago' | 'Quitado' | 'Quitado com ajuste';
export type TransferenciaDisponivel = AcertoFlexivelExibicao & Readonly<{ deParticipanteId: string; paraParticipanteId: string }>;
export type TipoRegistroPagamento = 'pagamento_declarado' | 'recebimento_registrado';
export type TipoDecisao = Exclude<DadosEventoAcerto['tipo'], TipoRegistroPagamento | 'ajuste_proposto'>;

/** Estado do grupo (ou da pessoa), sempre sobre saldos efetivos, sem arredondamento. */
export function estadoFinanceiro(
  saldos: readonly SaldoPendenteParticipante[], operacoes: readonly OperacaoAcerto[], participanteId?: string,
): EstadoFinanceiro {
  const relevantes = participanteId === undefined ? operacoes
    : operacoes.filter((o) => o.deParticipanteId === participanteId || o.paraParticipanteId === participanteId);
  const pendente = saldos.some((s) => (participanteId === undefined || s.participanteId === participanteId) && s.saldoPendenteCentavos !== 0);
  if (!pendente) return relevantes.some((o) => o.estado === 'aceito') ? 'Quitado com ajuste' : 'Quitado';
  if (relevantes.some((o) => o.estado === 'confirmado' || o.estado === 'aceito')) return 'Parcialmente pago';
  if (relevantes.some((o) => o.estado === 'declarado' || o.estado === 'proposto')) return 'Aguardando confirmação';
  return 'Pendente';
}

export function painelDeAcertos(grupo: Grupo, historico: HistoricoAcertos) {
  const conta = contaDaGalera(grupo);
  const saldos = calcularSaldosPendentes(grupo, historico);
  const operacoes = consultarOperacoesAcerto(grupo, historico);
  return Object.freeze({ conta, saldos, operacoes, estado: estadoFinanceiro(saldos, operacoes) });
}

/** O plano atual continua disponível. Auto tem o limite fixo do núcleo da #19. */
export function planoDeAcertos(grupo: Grupo, historico: HistoricoAcertos, modo: ModalidadeAcertoFlexivel, estrategia: EstrategiaOtimizacao) {
  const plano = sugerirAcertosOtimizados(grupo, historico, estrategia);
  return Object.freeze({ plano, propostas: apresentarTransferencias(grupo, plano.transferencias, modo) });
}

export function apresentarTransferencias(grupo: Grupo, transferencias: readonly SugestaoTransferencia[], modo: ModalidadeAcertoFlexivel): readonly TransferenciaDisponivel[] {
  const sugestoes = sugerirPagamentosFlexiveis(transferencias, modo);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  return Object.freeze(sugestoes.map((s) => Object.freeze({
    deParticipanteId: s.deParticipanteId, paraParticipanteId: s.paraParticipanteId,
    de: nome(s.deParticipanteId), para: nome(s.paraParticipanteId),
    valorExatoCentavos: s.valorExatoCentavos, valorRecomendadoCentavos: s.valorRecomendadoCentavos,
    diferencaPendenteCentavos: s.diferencaPendenteCentavos, excedenteSugeridoCentavos: s.excedenteSugeridoCentavos,
  })));
}

/** Excedente opcional da proposta não vira crédito: o formulário começa no exato. */
export function valorInicialPagamento(transferencia: TransferenciaDisponivel): string {
  return formatarCentavos(Math.min(transferencia.valorRecomendadoCentavos, transferencia.valorExatoCentavos)).replace(/[^\d,]/g, '');
}

export function valorDoPagamento(
  saldos: readonly SaldoPendenteParticipante[], transferencia: TransferenciaDisponivel,
  autorId: string, texto: string, tipo: TipoRegistroPagamento = 'pagamento_declarado',
): number {
  if (tipo === 'recebimento_registrado') {
    if (autorId !== transferencia.paraParticipanteId) throw new Error('Escolha o credor em “Quem é você?” antes de registrar.');
  } else if (autorId !== transferencia.deParticipanteId) throw new Error('Escolha o devedor em “Quem é você?” antes de declarar.');
  const valor = reaisParaCentavos(texto);
  if (valor <= 0) throw new Error('Informe um pagamento maior que zero.');
  const limite = saldoTransferivelEntre(saldos, transferencia.deParticipanteId, transferencia.paraParticipanteId);
  if (valor > limite) throw new Error(`O valor supera o saldo transferível de ${formatarCentavos(limite)}. O excedente sugerido não pode ser registrado como crédito.`);
  return valor;
}

export function acoesDaOperacao(operacao: OperacaoAcerto, autorId?: string): readonly TipoDecisao[] {
  if (operacao.tipo === 'pagamento' && operacao.estado === 'declarado') {
    if (autorId === operacao.paraParticipanteId) return ['pagamento_confirmado', 'pagamento_recusado'];
    if (autorId === operacao.deParticipanteId) return ['pagamento_cancelado'];
  }
  if (operacao.tipo === 'ajuste' && operacao.estado === 'proposto' && autorId === operacao.paraParticipanteId) {
    return ['ajuste_aceito', 'ajuste_recusado'];
  }
  return [];
}

export function podeProporAjuste(saldos: readonly SaldoPendenteParticipante[], operacoes: readonly OperacaoAcerto[], transferencia: TransferenciaDisponivel, autorId?: string): boolean {
  if (autorId !== transferencia.deParticipanteId) return false;
  const limite = saldoTransferivelEntre(saldos, transferencia.deParticipanteId, transferencia.paraParticipanteId);
  return limite > 0 && limite <= LIMITE_PERDAO_CENTAVOS && !operacoes.some((o) =>
    o.tipo === 'ajuste' && o.estado === 'proposto' && o.deParticipanteId === transferencia.deParticipanteId && o.paraParticipanteId === transferencia.paraParticipanteId);
}

export function formatarDataHora(instante: string): string {
  return new Date(instante).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const ROTULOS_EVENTOS: Record<DadosEventoAcerto['tipo'], string> = {
  pagamento_declarado: 'Pagamento declarado pelo devedor, aguardando confirmação',
  pagamento_confirmado: 'Declaração confirmada pelo credor',
  recebimento_registrado: 'Recebimento registrado pelo credor',
  pagamento_recusado: 'Declaração de pagamento recusada',
  pagamento_cancelado: 'Declaração de pagamento cancelada',
  ajuste_proposto: 'Perdão proposto — aguardando aceite',
  ajuste_aceito: 'Perdão aceito — não é dinheiro recebido',
  ajuste_recusado: 'Perdão recusado',
};

export function historicoFinanceiro(grupo: Grupo, historico: HistoricoAcertos) {
  const operacoes = new Map(consultarOperacoesAcerto(grupo, historico).map((o) => [o.id, o]));
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  return Object.freeze([...historico.eventos].reverse().map((evento) => {
    const operacao = operacoes.get(evento.operacaoId)!;
    return Object.freeze({
      id: evento.id, tipo: evento.tipo, rotulo: ROTULOS_EVENTOS[evento.tipo],
      de: nome(operacao.deParticipanteId), para: nome(operacao.paraParticipanteId),
      autor: nome(evento.autorId), valorCentavos: operacao.valorCentavos, ocorridoEm: evento.ocorridoEm,
      motivo: operacao.tipo === 'ajuste' ? operacao.motivo : undefined,
    });
  }));
}
