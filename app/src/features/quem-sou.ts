/**
 * "Quem é você": preferência deste aparelho, com um nome para os grupos. Não é login
 * e não muda nenhuma conta; só escolhe o ponto de vista das telas. Cada grupo
 * é lido sozinho: o que você deve num não desconta do que te devem em outro.
 * Sem React, para testar no Node.
 */
import { consultarOperacoesAcerto, sugerirAcertosPendentes } from '../domain/acertos.ts';
import type { HistoricoAcertos, HistoricosPorGrupo } from '../domain/modelos-acertos.ts';
import type { Grupo, Participante } from '../domain/modelos.ts';
import { somarCentavos } from '../domain/validacoes.ts';
import { situacaoDoGrupo, type SituacaoGrupo } from './painel.ts';
import { historicoDaGalera } from './comanda.ts';
import { limparNome } from './pessoas.ts';

/** ID do grupo → ID do participante que é você nele. */
export type Escolhas = Readonly<Record<string, string>>;

export type PreferenciaIdentidade = Readonly<{ nome: string | null; escolhasAntigas: Escolhas }>;

export function lerIdentidade(texto: string | null): PreferenciaIdentidade {
  if (texto) {
    try {
      const dados: unknown = JSON.parse(texto);
      if (dados && typeof dados === 'object' && 'versao' in dados && dados.versao === 2) {
        const nome = 'nome' in dados && typeof dados.nome === 'string' ? limparNome(dados.nome) : '';
        return { nome: nome || null, escolhasAntigas: {} };
      }
    } catch {
      return { nome: null, escolhasAntigas: {} };
    }
  }
  return { nome: null, escolhasAntigas: lerEscolhas(texto) };
}

export function gravarIdentidade(nome: string | null): string {
  return JSON.stringify({ versao: 2, nome });
}

export function chaveNome(nome: string): string {
  return limparNome(nome).normalize('NFC').toLocaleLowerCase('pt-BR');
}

export function nomesDisponiveis(grupos: readonly Grupo[]): readonly string[] {
  const nomes = new Map<string, string>();
  for (const grupo of grupos) {
    for (const pessoa of grupo.participantes) {
      const chave = chaveNome(pessoa.nome);
      if (!nomes.has(chave)) nomes.set(chave, limparNome(pessoa.nome));
    }
  }
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** IDs são locais ao grupo. Só associa um nome quando há uma única correspondência. */
export function escolhasDaIdentidade(grupos: readonly Grupo[], preferencia: PreferenciaIdentidade): Escolhas {
  if (!preferencia.nome) return preferencia.escolhasAntigas;
  const chave = chaveNome(preferencia.nome);
  return Object.fromEntries(grupos.flatMap((grupo) => {
    const correspondencias = grupo.participantes.filter((pessoa) => chaveNome(pessoa.nome) === chave);
    return correspondencias.length === 1 ? [[grupo.id, correspondencias[0].id]] : [];
  }));
}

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
  contraparteId: string;
  nome: string;
  direcao: 'te-deve' | 'voce-deve';
  valorCentavos: number;
}>;

function meusAcertosNoGrupo(grupo: Grupo, eu: string, historico: HistoricoAcertos): MeuAcerto[] {
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  return sugerirAcertosPendentes(grupo, historico)
    .filter((a) => a.deParticipanteId === eu || a.paraParticipanteId === eu)
    .map((a) => {
      const recebo = a.paraParticipanteId === eu;
      const contraparteId = recebo ? a.deParticipanteId : a.paraParticipanteId;
      return Object.freeze({
        grupoId: grupo.id, grupo: grupo.nome, contraparteId, valorCentavos: a.valorCentavos,
        nome: nome(contraparteId),
        direcao: recebo ? 'te-deve' as const : 'voce-deve' as const,
      });
    });
}

export type MeuPainel = Readonly<{
  acertos: readonly MeuAcerto[];
  /** Totais separados. A diferença exibida no resumo é uma projeção. */
  teDevemCentavos: number;
  voceDeveCentavos: number;
  /** Grupos em que você já disse quem é. */
  gruposComEscolha: number;
  /** Grupos com despesas e sem escolha: ficam fora dos totais. */
  semEscolha: readonly Grupo[];
}>;

export function totaisDosAcertos(acertos: readonly MeuAcerto[]) {
  const soma = (direcao: MeuAcerto['direcao']) => acertos.filter((a) => a.direcao === direcao)
    .reduce((total, a) => somarCentavos(total, a.valorCentavos), 0);
  return { teDevemCentavos: soma('te-deve'), voceDeveCentavos: soma('voce-deve') };
}

export function meuPainel(grupos: readonly Grupo[], escolhas: Escolhas, historicos?: HistoricosPorGrupo): MeuPainel {
  const acertos = grupos.flatMap((g) => {
    const eu = euNoGrupo(g, escolhas);
    return eu ? meusAcertosNoGrupo(g, eu.id, historicoDaGalera(g, historicos)) : [];
  });
  return Object.freeze({
    acertos: Object.freeze(acertos),
    ...totaisDosAcertos(acertos),
    gruposComEscolha: grupos.filter((g) => euNoGrupo(g, escolhas)).length,
    semEscolha: Object.freeze(grupos.filter((g) => g.despesas.length > 0 && !euNoGrupo(g, escolhas))),
  });
}

/** Mantém acesso às declarações e ao histórico mesmo depois de zerar os saldos. */
export function meusRegistros(grupos: readonly Grupo[], escolhas: Escolhas, historicos: HistoricosPorGrupo) {
  return grupos.flatMap((grupo) => {
    const eu = euNoGrupo(grupo, escolhas);
    if (!eu) return [];
    const operacoes = consultarOperacoesAcerto(grupo, historicoDaGalera(grupo, historicos))
      .filter((o) => o.deParticipanteId === eu.id || o.paraParticipanteId === eu.id);
    if (operacoes.length === 0) return [];
    return [{ grupo, total: operacoes.length, aguardando: operacoes.filter((o) => o.estado === 'declarado' || o.estado === 'proposto').length }];
  });
}

export type SituacaoParaMim =
  | SituacaoGrupo
  | Readonly<{ tipo: 'receber' | 'pagar'; valorCentavos: number }>
  /** O grupo ainda tem acertos, mas nenhum com você. */
  | Readonly<{ tipo: 'voce-zerado' }>;

/** O que mostrar no cartão do grupo. Sem escolha, vale a situação do grupo. */
export function situacaoParaMim(grupo: Grupo, escolhas: Escolhas, historico: HistoricoAcertos = historicoDaGalera(grupo)): SituacaoParaMim {
  const geral = situacaoDoGrupo(grupo, historico);
  const eu = euNoGrupo(grupo, escolhas);
  if (!eu || geral.tipo !== 'pendente') return geral;
  const meus = meusAcertosNoGrupo(grupo, eu.id, historico);
  if (meus.length === 0) return { tipo: 'voce-zerado' };
  // Num mesmo grupo a pessoa só recebe ou só paga.
  const valorCentavos = meus.reduce((total, a) => somarCentavos(total, a.valorCentavos), 0);
  return { tipo: meus[0].direcao === 'te-deve' ? 'receber' : 'pagar', valorCentavos };
}
