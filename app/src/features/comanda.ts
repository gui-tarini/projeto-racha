/**
 * Leitura pronta para a tela: o que o rolê (sessão) e a galera (grupo) devem e
 * recebem. Só junta resultados do domínio; nenhum cálculo financeiro novo.
 * Sem React, para testar no Node.
 */
import { calcularResumoFinanceiro, sugerirAcertos } from '../domain/financeiro.ts';
import type { Despesa, Grupo, Sessao } from '../domain/modelos.ts';
import { consultarPresentes } from '../domain/sessoes.ts';
import { somarCentavos } from '../domain/validacoes.ts';
import { acompanhantesNasContas } from './pessoas.ts';
import { formatarCentavos } from './valores.ts';

export type LinhaSaldo = Readonly<{
  participanteId: string;
  nome: string;
  /** Acompanhantes que entraram nas contas desta pessoa (foto das despesas). */
  acompanhantes: number;
  pagoCentavos: number;
  consumoCentavos: number;
  saldoCentavos: number;
}>;

export type Acerto = Readonly<{ de: string; para: string; valorCentavos: number }>;

export type Conta = Readonly<{
  totalCentavos: number;
  despesas: readonly Despesa[];
  saldos: readonly LinhaSaldo[];
  acertos: readonly Acerto[];
}>;

function montarConta(grupo: Grupo, despesas: readonly Despesa[], incluir: (id: string) => boolean): Conta {
  const recorte: Grupo = { ...grupo, despesas };
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  const saldos = calcularResumoFinanceiro(recorte)
    .filter((item) => incluir(item.participanteId) || item.pagoCentavos > 0 || item.consumoCentavos > 0)
    .map((item) => Object.freeze({
      ...item,
      nome: nome(item.participanteId),
      acompanhantes: acompanhantesNasContas(despesas, item.participanteId),
    }));
  const acertos = sugerirAcertos(recorte).map((item) => Object.freeze({
    de: nome(item.deParticipanteId), para: nome(item.paraParticipanteId), valorCentavos: item.valorCentavos,
  }));
  const totalCentavos = despesas.reduce((total, item) => somarCentavos(total, item.valorCentavos), 0);
  return Object.freeze({ totalCentavos, despesas, saldos: Object.freeze(saldos), acertos: Object.freeze(acertos) });
}

/** Só este rolê: quem esteve, pagou ou consumiu nele. */
export function contaDoRole(grupo: Grupo, sessaoId: string): Conta {
  const sessao = grupo.sessoes.find((s) => s.id === sessaoId);
  if (!sessao) throw new Error('Rolê não encontrado.');
  const estiveram = new Set(sessao.presencas.map((p) => p.participanteId));
  const despesas = grupo.despesas.filter((d) => d.sessaoId === sessaoId);
  return montarConta(grupo, despesas, (id) => estiveram.has(id));
}

/** Todos os rolês da galera; é aqui que sai o "quem paga quem" final. */
export function contaDaGalera(grupo: Grupo): Conta {
  return montarConta(grupo, grupo.despesas, () => true);
}

/**
 * Quem está na mesa agora. Se o relógio do aparelho voltou para antes do
 * início, consulta no próprio início em vez de quebrar a tela.
 */
export function presentesAgora(grupo: Grupo, sessao: Sessao, agora: string): ReadonlySet<string> {
  const instante = sessao.fimEm ?? (agora < sessao.inicioEm ? sessao.inicioEm : agora);
  return new Set(consultarPresentes(grupo, sessao.id, instante).map((p) => p.id));
}

export type Situacao = 'recebe' | 'paga' | 'zerado';

export function situacaoSaldo(saldoCentavos: number): Situacao {
  if (saldoCentavos > 0) return 'recebe';
  if (saldoCentavos < 0) return 'paga';
  return 'zerado';
}

/** Texto para mandar no grupo da galera. Deixa claro que nada foi pago pelo app. */
export function textoParaCompartilhar(titulo: string, conta: Conta): string {
  const linhas = [`${titulo} — total ${formatarCentavos(conta.totalCentavos)}`];
  if (conta.acertos.length === 0) linhas.push('Tudo certo: ninguém deve ninguém.');
  else {
    linhas.push('Quem paga quem:');
    for (const acerto of conta.acertos) linhas.push(`• ${acerto.de} → ${acerto.para}: ${formatarCentavos(acerto.valorCentavos)}`);
  }
  linhas.push('Feito no Racha. O app só calcula; o acerto é entre vocês.');
  return linhas.join('\n');
}
