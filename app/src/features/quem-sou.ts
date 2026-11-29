/**
 * "Quem é você": preferência deste aparelho, uma pessoa por grupo. Não é login
 * e não muda nenhuma conta; só escolhe o ponto de vista das telas. Cada grupo
 * é lido sozinho: o que você deve num não desconta do que te devem em outro.
 * Sem React, para testar no Node.
 */
import { sugerirAcertos } from '../domain/financeiro.ts';
import type { Grupo, Participante } from '../domain/modelos.ts';
import { somarCentavos } from '../domain/validacoes.ts';
import { situacaoDoGrupo, type SituacaoGrupo } from './painel.ts';

/** ID do grupo → ID do participante que é você nele. */
export type Escolhas = Readonly<Record<string, string>>;

/** Lê o texto gravado. Conteúdo inválido vira "nada escolhido", nunca um palpite. */
export function lerEscolhas(texto: string | null): Escolhas {
  if (!texto) return {};
  try {
    const dados: unknown = JSON.parse(texto);
    if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return {};
    return Object.fromEntries(Object.entries(dados).filter((par): par is [string, string] => typeof par[1] === 'string'));
  } catch {
    return {};
  }
}

/** Marca quem é você no grupo; `null` desmarca. */
export function escolher(escolhas: Escolhas, grupoId: string, participanteId: string | null): Escolhas {
  const proximas = { ...escolhas };
  if (participanteId === null) delete proximas[grupoId];
  else proximas[grupoId] = participanteId;
  return proximas;
}

/** Quem é você neste grupo. Uma escolha que não existe mais é ignorada. */
export function euNoGrupo(grupo: Grupo, escolhas: Escolhas): Participante | undefined {
  return grupo.participantes.find((p) => p.id === escolhas[grupo.id]);
}

/** "Gui", "Gui, Guilherme" ou `null` quando nada foi escolhido. */
export function meusNomes(grupos: readonly Grupo[], escolhas: Escolhas): string | null {
  const nomes = grupos.flatMap((g) => euNoGrupo(g, escolhas)?.nome ?? []);
  return nomes.length === 0 ? null : [...new Set(nomes)].join(', ');
}

export type MeuAcerto = Readonly<{
  grupoId: string;
  grupo: string;
  /** A outra pessoa da transferência. */
  nome: string;
  direcao: 'te-deve' | 'voce-deve';
  valorCentavos: number;
}>;

function meusAcertosNoGrupo(grupo: Grupo, eu: string): MeuAcerto[] {
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  return sugerirAcertos(grupo)
    .filter((a) => a.deParticipanteId === eu || a.paraParticipanteId === eu)
    .map((a) => {
      const recebo = a.paraParticipanteId === eu;
      return Object.freeze({
        grupoId: grupo.id, grupo: grupo.nome, valorCentavos: a.valorCentavos,
        nome: nome(recebo ? a.deParticipanteId : a.paraParticipanteId),
        direcao: recebo ? 'te-deve' as const : 'voce-deve' as const,
      });
    });
}

export type MeuPainel = Readonly<{
  acertos: readonly MeuAcerto[];
  /** Somas separadas. Não há saldo líquido: isso compensaria grupos sem autorização. */
  teDevemCentavos: number;
  voceDeveCentavos: number;
  /** Grupos em que você já disse quem é. */
  gruposComEscolha: number;
  /** Grupos com despesas e sem escolha: ficam fora dos totais. */
  semEscolha: readonly Grupo[];
}>;

export function meuPainel(grupos: readonly Grupo[], escolhas: Escolhas): MeuPainel {
  const acertos = grupos.flatMap((g) => {
    const eu = euNoGrupo(g, escolhas);
    return eu ? meusAcertosNoGrupo(g, eu.id) : [];
  });
  const soma = (direcao: MeuAcerto['direcao']) => acertos.filter((a) => a.direcao === direcao)
    .reduce((total, a) => somarCentavos(total, a.valorCentavos), 0);
  return Object.freeze({
    acertos: Object.freeze(acertos),
    teDevemCentavos: soma('te-deve'),
    voceDeveCentavos: soma('voce-deve'),
    gruposComEscolha: grupos.filter((g) => euNoGrupo(g, escolhas)).length,
    semEscolha: Object.freeze(grupos.filter((g) => g.despesas.length > 0 && !euNoGrupo(g, escolhas))),
  });
}

export type SituacaoParaMim =
  | SituacaoGrupo
  | Readonly<{ tipo: 'receber' | 'pagar'; valorCentavos: number }>
  /** O grupo ainda tem acertos, mas nenhum com você. */
  | Readonly<{ tipo: 'voce-zerado' }>;

/** O que mostrar no cartão do grupo. Sem escolha, vale a situação do grupo. */
export function situacaoParaMim(grupo: Grupo, escolhas: Escolhas): SituacaoParaMim {
  const geral = situacaoDoGrupo(grupo);
  const eu = euNoGrupo(grupo, escolhas);
  if (!eu || geral.tipo !== 'pendente') return geral;
  const meus = meusAcertosNoGrupo(grupo, eu.id);
  if (meus.length === 0) return { tipo: 'voce-zerado' };
  // Num mesmo grupo a pessoa só recebe ou só paga.
  const valorCentavos = meus.reduce((total, a) => somarCentavos(total, a.valorCentavos), 0);
  return { tipo: meus[0].direcao === 'te-deve' ? 'receber' : 'pagar', valorCentavos };
}
