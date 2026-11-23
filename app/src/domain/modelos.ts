import type { ParcelaRateio } from './rateio-igualitario.ts';

export type Participante = Readonly<{ id: string; nome: string }>;

export type IntervaloPresenca = Readonly<{
  participanteId: string;
  entradaEm: string;
  saidaEm: string | null;
}>;

export type Sessao = Readonly<{
  id: string;
  grupoId: string;
  nome: string;
  inicioEm: string;
  fimEm: string | null;
  presencas: readonly IntervaloPresenca[];
}>;

export type Despesa = Readonly<{
  id: string;
  grupoId: string;
  sessaoId: string;
  descricao: string;
  valorCentavos: number;
  ocorridaEm: string;
  pagadorId: string;
  consumidoresIds: readonly string[];
  parcelas: readonly Readonly<ParcelaRateio>[];
}>;

/** Estado de um único grupo em memória. As funções retornam novas versões. */
export type Grupo = Readonly<{
  id: string;
  nome: string;
  participantes: readonly Participante[];
  sessoes: readonly Sessao[];
  despesas: readonly Despesa[];
}>;

export type ResumoParticipante = Readonly<{
  participanteId: string;
  pagoCentavos: number;
  consumoCentavos: number;
  saldoCentavos: number;
}>;

export type SugestaoTransferencia = Readonly<{
  grupoId: string;
  deParticipanteId: string;
  paraParticipanteId: string;
  valorCentavos: number;
}>;
