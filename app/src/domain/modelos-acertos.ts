export type EstadoPagamento = 'declarado' | 'confirmado' | 'recusado' | 'cancelado';
export type EstadoAjuste = 'proposto' | 'aceito' | 'recusado';

type IdentificacaoEvento = Readonly<{
  id: string;
  operacaoId: string;
  /** Autoria informada no aparelho; não comprova identidade. */
  autorId: string;
  ocorridoEm: string;
}>;

type ValoresOperacao = Readonly<{
  deParticipanteId: string;
  paraParticipanteId: string;
  valorCentavos: number;
}>;

export type DadosEventoAcerto = IdentificacaoEvento & (
  | (ValoresOperacao & Readonly<{ tipo: 'pagamento_declarado' | 'recebimento_registrado' }>)
  | (ValoresOperacao & Readonly<{ tipo: 'ajuste_proposto'; motivo: string }>)
  | Readonly<{
      tipo: 'pagamento_confirmado' | 'pagamento_recusado' | 'pagamento_cancelado'
        | 'ajuste_aceito' | 'ajuste_recusado';
    }>
);

export type EventoAcerto = DadosEventoAcerto & Readonly<{
  grupoId: string;
  versao: number;
  /** Prefixo das despesas existente quando este evento foi registrado. */
  despesasIds: readonly string[];
}>;

export type HistoricoAcertos = Readonly<{
  grupoId: string;
  versao: number;
  eventos: readonly EventoAcerto[];
}>;

export type HistoricosPorGrupo = Readonly<Record<string, HistoricoAcertos>>;

type OperacaoBase = ValoresOperacao & Readonly<{
  id: string;
  grupoId: string;
  criadaEm: string;
  atualizadaEm: string;
}>;

export type OperacaoAcerto = OperacaoBase & (
  | Readonly<{ tipo: 'pagamento'; estado: EstadoPagamento }>
  | Readonly<{ tipo: 'ajuste'; estado: EstadoAjuste; motivo: string }>
);

export type SaldoPendenteParticipante = Readonly<{
  participanteId: string;
  saldoDespesasCentavos: number;
  pagamentosEnviadosCentavos: number;
  pagamentosRecebidosCentavos: number;
  perdaoRecebidoCentavos: number;
  perdaoConcedidoCentavos: number;
  /** Positivo: tem a receber. Negativo: ainda deve. */
  saldoPendenteCentavos: number;
}>;
