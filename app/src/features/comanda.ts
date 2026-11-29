/**
 * Leitura pronta para a tela: o que o rolê (sessão) e a galera (grupo) devem e
 * recebem. Só junta resultados do domínio; nenhum cálculo financeiro novo.
 * Sem React, para testar no Node.
 */
import { calcularResumoFinanceiro, sugerirAcertos } from '../domain/financeiro.ts';
import type { ModalidadeAcertoFlexivel } from '../domain/acerto-flexivel.ts';
import { criarHistoricoAcertos } from '../domain/acertos.ts';
import type { HistoricoAcertos, HistoricosPorGrupo } from '../domain/modelos-acertos.ts';
import type { Despesa, Grupo, Sessao } from '../domain/modelos.ts';
import { sugerirAcertosOtimizadosFlexiveis, type EstrategiaOtimizacao } from '../domain/otimizacao-transferencias.ts';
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

/** Sem mapa, mantém compatibilidade com consultas originais; mapa incompleto é erro. */
export function historicoDaGalera(grupo: Grupo, historicos?: HistoricosPorGrupo): HistoricoAcertos {
  if (historicos === undefined) return criarHistoricoAcertos(grupo.id);
  const historico = historicos[grupo.id];
  if (!historico || historico.grupoId !== grupo.id) throw new Error('Histórico financeiro do grupo não carregado.');
  return historico;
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

/** Propostas opcionais para a UI; não substituem os saldos exatos da Conta. */
export type AcertoFlexivelExibicao = Readonly<{
  de: string;
  para: string;
  valorExatoCentavos: number;
  valorRecomendadoCentavos: number;
  diferencaPendenteCentavos: number;
  excedenteSugeridoCentavos: number;
}>;

/**
 * Histórico vazio mantém compatibilidade com consultas sem pagamentos.
 * Quem fornecer histórico deve usar estas propostas pendentes em
 * ambos os modos; Conta.acertos continua sendo a referência original das despesas.
 * A otimização é optativa e sempre precede o arredondamento.
 */
export function acertosFlexiveisDaGalera(
  grupo: Grupo,
  modalidade: ModalidadeAcertoFlexivel,
  historico: HistoricoAcertos = criarHistoricoAcertos(grupo.id),
  estrategia: EstrategiaOtimizacao = 'atual',
): readonly AcertoFlexivelExibicao[] {
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  const { sugestoes } = sugerirAcertosOtimizadosFlexiveis(grupo, historico, modalidade, estrategia);
  return Object.freeze(sugestoes.map((sugestao) =>
    Object.freeze({
      de: nome(sugestao.deParticipanteId),
      para: nome(sugestao.paraParticipanteId),
      valorExatoCentavos: sugestao.valorExatoCentavos,
      valorRecomendadoCentavos: sugestao.valorRecomendadoCentavos,
      diferencaPendenteCentavos: sugestao.diferencaPendenteCentavos,
      excedenteSugeridoCentavos: sugestao.excedenteSugeridoCentavos,
    }),
  ));
}

/** A sessão é um recorte original; pagamentos não são atribuídos a uma sessão. */
export function textoParaCompartilharSessao(grupo: Grupo, sessaoId: string, historico: HistoricoAcertos): string {
  const sessao = grupo.sessoes.find((s) => s.id === sessaoId);
  if (!sessao) throw new Error('Rolê não encontrado.');
  const original = contaDoRole(grupo, sessaoId);
  return [
    'Referência original da sessão, antes dos pagamentos e ajustes do grupo:',
    textoParaCompartilhar(sessao.nome, original),
    'Os acertos são registrados por grupo, sem atribuição a uma sessão. Para pagar agora, confira as pendências abaixo.',
    textoParaCompartilharAcertoFlexivel(`Pendências atuais de ${grupo.nome}`, contaDaGalera(grupo),
      acertosFlexiveisDaGalera(grupo, 'exato', historico), 'exato'),
  ].join('\n\n');
}

/** Compartilha o modo visual selecionado sem anunciar pagamento nem quitação. */
export function textoParaCompartilharAcertoFlexivel(
  titulo: string,
  conta: Conta,
  acertos: readonly AcertoFlexivelExibicao[],
  modalidade: ModalidadeAcertoFlexivel,
): string {
  const linhas = [
    `${titulo} — gasto total ${formatarCentavos(conta.totalCentavos)}`,
    modalidade === 'leve' ? 'Sugestões de acerto (modo Leve):' : 'Acertos exatos:',
  ];
  if (acertos.length === 0) linhas.push('Tudo certo: ninguém deve ninguém.');
  for (const acerto of acertos) {
    linhas.push(`• ${acerto.de} → ${acerto.para}: ${formatarCentavos(acerto.valorRecomendadoCentavos)}`);
    if (modalidade === 'leve') {
      const detalhe = acerto.diferencaPendenteCentavos > 0
        ? `faltariam ${formatarCentavos(acerto.diferencaPendenteCentavos)} se pagasse a sugestão.`
        : acerto.excedenteSugeridoCentavos > 0
          ? `excedente sugerido de ${formatarCentavos(acerto.excedenteSugeridoCentavos)} acima da dívida; opcional, somente se a pessoa concordar.`
          : 'sem diferença.';
      linhas.push(`  Exato: ${formatarCentavos(acerto.valorExatoCentavos)}; ${detalhe}`);
    }
  }
  linhas.push('São apenas sugestões. Compartilhar não registra pagamento, quitação, crédito ou perdão pelo Racha.');
  return linhas.join('\n');
}
