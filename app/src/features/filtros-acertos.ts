import type { Grupo } from '../domain/modelos.ts';
import { euNoGrupo, type Escolhas, type MeuAcerto } from './quem-sou.ts';
import { rotularGrupos } from './rotulos-grupos.ts';

export type FiltrosAcertos = Readonly<{
  direcao: 'todos' | MeuAcerto['direcao'];
  pessoa: string | null;
  grupoId: string | null;
}>;

export const SEM_FILTROS: FiltrosAcertos = { direcao: 'todos', pessoa: null, grupoId: null };

export function chaveContraparte(grupoId: string, participanteId: string) {
  return JSON.stringify([grupoId, participanteId]);
}

export function opcoesDeAcertos(grupos: readonly Grupo[], escolhas: Escolhas) {
  const daSoma = grupos.filter((grupo) => grupo.despesas.length > 0 && euNoGrupo(grupo, escolhas));
  const rotulados = rotularGrupos(daSoma);
  const rotulos = new Map(rotulados.map((g) => [g.id, g.rotulo]));
  const pessoas = daSoma.flatMap((grupo) => {
    // Participantes das despesas continuam disponíveis após quitar um acerto.
    const envolvidos = new Set(grupo.despesas.flatMap((d) => [d.pagadorId, ...d.consumidoresIds]));
    return grupo.participantes.filter((p) => p.id !== escolhas[grupo.id] && envolvidos.has(p.id))
      .map((p) => ({ id: chaveContraparte(grupo.id, p.id), nome: p.nome, contexto: rotulos.get(grupo.id)! }));
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.contexto.localeCompare(b.contexto, 'pt-BR'));
  return { grupos: rotulados, pessoas };
}

export function filtrosDisponiveis(filtros: FiltrosAcertos, opcoes: ReturnType<typeof opcoesDeAcertos>): FiltrosAcertos {
  const pessoa = opcoes.pessoas.some((p) => p.id === filtros.pessoa) ? filtros.pessoa : null;
  const grupoId = opcoes.grupos.some((g) => g.id === filtros.grupoId) ? filtros.grupoId : null;
  return pessoa === filtros.pessoa && grupoId === filtros.grupoId ? filtros : { ...filtros, pessoa, grupoId };
}

export function temFiltroDeAcertos(filtros: FiltrosAcertos) {
  return filtros.direcao !== 'todos' || filtros.pessoa !== null || filtros.grupoId !== null;
}

export function filtrarAcertos(acertos: readonly MeuAcerto[], filtros: FiltrosAcertos) {
  return acertos.filter((acerto) =>
    (filtros.direcao === 'todos' || acerto.direcao === filtros.direcao)
    && (filtros.grupoId === null || acerto.grupoId === filtros.grupoId)
    && (filtros.pessoa === null || chaveContraparte(acerto.grupoId, acerto.contraparteId) === filtros.pessoa));
}
