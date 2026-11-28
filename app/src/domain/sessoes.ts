import { obterParticipante } from './grupos.ts';
import type { Grupo, IntervaloPresenca, Participante, Sessao } from './modelos.ts';
import { normalizarInstante, validarTexto } from './validacoes.ts';

export function obterSessao(grupo: Grupo, sessaoId: string): Sessao {
  validarTexto(sessaoId, 'ID da sessão');
  const sessao = grupo.sessoes.find((item) => item.id === sessaoId);
  if (!sessao || sessao.grupoId !== grupo.id) throw new Error('Sessão não pertence ao grupo.');
  return sessao;
}

function substituirSessao(grupo: Grupo, sessao: Sessao): Grupo {
  return Object.freeze({
    ...grupo,
    sessoes: Object.freeze(grupo.sessoes.map((item) => item.id === sessao.id ? sessao : item)),
  });
}

/** Compartilhada por presença, encerramento e confirmação de despesas. */
export function validarOperacaoNaSessao(grupo: Grupo, sessao: Sessao, instante: string): void {
  if (sessao.fimEm !== null) throw new Error('A sessão está encerrada.');
  let ultimo = sessao.inicioEm;
  for (const intervalo of sessao.presencas) {
    if (intervalo.entradaEm > ultimo) ultimo = intervalo.entradaEm;
    if (intervalo.saidaEm !== null && intervalo.saidaEm > ultimo) ultimo = intervalo.saidaEm;
  }
  for (const despesa of grupo.despesas) {
    if (despesa.sessaoId === sessao.id && despesa.ocorridaEm > ultimo) ultimo = despesa.ocorridaEm;
  }
  if (instante < ultimo) throw new RangeError('Operações da sessão devem seguir ordem cronológica.');
}

export function iniciarSessao(
  grupo: Grupo,
  dados: { id: string; nome: string; inicioEm: string },
): Grupo {
  validarTexto(dados.id, 'ID da sessão');
  validarTexto(dados.nome, 'Nome da sessão');
  if (grupo.sessoes.some((item) => item.id === dados.id)) throw new Error('ID de sessão duplicado.');
  const sessao: Sessao = Object.freeze({
    id: dados.id,
    grupoId: grupo.id,
    nome: dados.nome,
    inicioEm: normalizarInstante(dados.inicioEm),
    fimEm: null,
    presencas: Object.freeze([]),
  });
  return Object.freeze({ ...grupo, sessoes: Object.freeze([...grupo.sessoes, sessao]) });
}

export function registrarEntrada(
  grupo: Grupo, sessaoId: string, participanteId: string, entradaEm: string,
): Grupo {
  const sessao = obterSessao(grupo, sessaoId);
  obterParticipante(grupo, participanteId);
  const instante = normalizarInstante(entradaEm);
  validarOperacaoNaSessao(grupo, sessao, instante);
  if (sessao.presencas.some((item) => item.participanteId === participanteId && item.saidaEm === null)) {
    throw new Error('Participante já está presente.');
  }
  const intervalo: IntervaloPresenca = Object.freeze({ participanteId, entradaEm: instante, saidaEm: null });
  return substituirSessao(grupo, Object.freeze({
    ...sessao, presencas: Object.freeze([...sessao.presencas, intervalo]),
  }));
}

export function registrarSaida(
  grupo: Grupo, sessaoId: string, participanteId: string, saidaEm: string,
): Grupo {
  const sessao = obterSessao(grupo, sessaoId);
  obterParticipante(grupo, participanteId);
  const instante = normalizarInstante(saidaEm);
  validarOperacaoNaSessao(grupo, sessao, instante);
  const aberto = sessao.presencas.find((item) => item.participanteId === participanteId && item.saidaEm === null);
  if (!aberto) throw new Error('Participante não está presente.');
  if (instante <= aberto.entradaEm) throw new RangeError('Saída deve ser posterior à entrada.');
  return substituirSessao(grupo, Object.freeze({
    ...sessao,
    presencas: Object.freeze(sessao.presencas.map((item) => (
      item === aberto ? Object.freeze({ ...item, saidaEm: instante }) : item
    ))),
  }));
}

export function encerrarSessao(grupo: Grupo, sessaoId: string, fimEm: string): Grupo {
  const sessao = obterSessao(grupo, sessaoId);
  const instante = normalizarInstante(fimEm);
  validarOperacaoNaSessao(grupo, sessao, instante);
  // Quem não marcou saída sai junto com o encerramento; nada bloqueia o fechamento.
  const presencas = sessao.presencas.map((item) => (
    item.saidaEm === null ? Object.freeze({ ...item, saidaEm: instante }) : item
  ));
  return substituirSessao(grupo, Object.freeze({
    ...sessao, fimEm: instante, presencas: Object.freeze(presencas),
  }));
}

export function consultarPresentes(
  grupo: Grupo, sessaoId: string, instanteEm: string,
): readonly Participante[] {
  const sessao = obterSessao(grupo, sessaoId);
  const instante = normalizarInstante(instanteEm);
  if (instante < sessao.inicioEm || (sessao.fimEm !== null && instante > sessao.fimEm)) {
    throw new RangeError('Consulta fora do período da sessão.');
  }
  // A ordem de cadastro é estável, inclusive depois de saídas e retornos.
  return Object.freeze(grupo.participantes.filter((participante) => (
    sessao.presencas.some((item) => item.participanteId === participante.id
      && item.entradaEm <= instante && (item.saidaEm === null || instante < item.saidaEm))
  )));
}
