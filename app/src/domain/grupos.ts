import type { Grupo, Participante } from './modelos.ts';
import { validarAcompanhantes } from './rateio-igualitario.ts';
import { validarTexto } from './validacoes.ts';

export function criarGrupo(dados: { id: string; nome: string }): Grupo {
  validarTexto(dados.id, 'ID do grupo');
  validarTexto(dados.nome, 'Nome do grupo');
  return Object.freeze({
    id: dados.id,
    nome: dados.nome,
    participantes: Object.freeze([]),
    sessoes: Object.freeze([]),
    despesas: Object.freeze([]),
  });
}

export function renomearGrupo(grupo: Grupo, nome: string): Grupo {
  validarTexto(nome, 'Nome do grupo');
  return Object.freeze({ ...grupo, nome });
}

export function consultarParticipantes(grupo: Grupo): readonly Participante[] {
  return grupo.participantes;
}

export function obterParticipante(grupo: Grupo, participanteId: string): Participante {
  validarTexto(participanteId, 'ID do participante');
  const participante = grupo.participantes.find((item) => item.id === participanteId);
  if (!participante) throw new Error('Participante não pertence ao grupo.');
  return participante;
}

/** Sem acompanhantes, o campo nem é gravado: registros antigos continuam iguais. */
function montarParticipante(id: string, nome: string, acompanhantes: number): Participante {
  validarAcompanhantes(acompanhantes);
  return Object.freeze(acompanhantes > 0 ? { id, nome, acompanhantes } : { id, nome });
}

export function cadastrarParticipante(grupo: Grupo, dados: Participante): Grupo {
  validarTexto(dados.id, 'ID do participante');
  validarTexto(dados.nome, 'Nome do participante');
  if (grupo.participantes.some((item) => item.id === dados.id)) {
    throw new Error('ID de participante duplicado no grupo.');
  }
  const participante = montarParticipante(dados.id, dados.nome, dados.acompanhantes ?? 0);
  return Object.freeze({
    ...grupo,
    participantes: Object.freeze([...grupo.participantes, participante]),
  });
}

export function renomearParticipante(grupo: Grupo, participanteId: string, nome: string): Grupo {
  obterParticipante(grupo, participanteId);
  validarTexto(nome, 'Nome do participante');
  return Object.freeze({
    ...grupo,
    participantes: Object.freeze(grupo.participantes.map((item) => (
      item.id === participanteId ? Object.freeze({ ...item, nome }) : item
    ))),
  });
}

/** Vale para os próximos lançamentos; despesas já confirmadas não mudam. */
export function definirAcompanhantes(grupo: Grupo, participanteId: string, quantidade: number): Grupo {
  obterParticipante(grupo, participanteId);
  return Object.freeze({
    ...grupo,
    participantes: Object.freeze(grupo.participantes.map((item) => (
      item.id === participanteId ? montarParticipante(item.id, item.nome, quantidade) : item
    ))),
  });
}
