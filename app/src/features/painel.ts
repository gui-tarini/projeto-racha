/**
 * Situação e status de cada grupo, para Início e Grupos. Não calcula dinheiro
 * por conta própria: só soma as sugestões de acerto do domínio. Sem React, para
 * testar no Node.
 */
import type { Grupo } from '../domain/modelos.ts';
import type { HistoricoAcertos } from '../domain/modelos-acertos.ts';
import { criarHistoricoAcertos, sugerirAcertosPendentes } from '../domain/acertos.ts';
import { somarCentavos } from '../domain/validacoes.ts';

export type SituacaoGrupo =
  | Readonly<{ tipo: 'sem-despesas' }>
  | Readonly<{ tipo: 'acertado' }>
  | Readonly<{ tipo: 'pendente'; valorCentavos: number }>;

function totalDe(acertos: readonly Readonly<{ valorCentavos: number }>[]): number {
  return acertos.reduce((total, acerto) => somarCentavos(total, acerto.valorCentavos), 0);
}

/** Quanto ainda precisa trocar de mãos dentro do grupo. */
export function situacaoDoGrupo(grupo: Grupo, historico: HistoricoAcertos = criarHistoricoAcertos(grupo.id)): SituacaoGrupo {
  if (grupo.despesas.length === 0) return { tipo: 'sem-despesas' };
  const valorCentavos = totalDe(sugerirAcertosPendentes(grupo, historico));
  return valorCentavos === 0 ? { tipo: 'acertado' } : { tipo: 'pendente', valorCentavos };
}

/** Dias de calendário no fuso do aparelho (não blocos de 24 horas). */
function diasEntre(antes: Date, depois: Date): number {
  const dia = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dia(depois) - dia(antes)) / 86_400_000);
}

/** "sessão aberta agora", "última sessão há 2 dias"… */
export function statusDoGrupo(grupo: Grupo, agora: Date): string {
  if (grupo.sessoes.some((s) => s.fimEm === null)) return 'sessão aberta agora';
  const ultima = grupo.sessoes.reduce((maior, s) => (s.fimEm! > maior ? s.fimEm! : maior), '');
  if (!ultima) return 'sem sessão ainda';
  const dias = Math.max(0, diasEntre(new Date(ultima), agora));
  if (dias === 0) return 'última sessão hoje';
  return dias === 1 ? 'última sessão ontem' : `última sessão há ${dias} dias`;
}
