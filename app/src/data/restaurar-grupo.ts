import { registrarDespesa } from '../domain/despesas.ts';
import { calcularResumoFinanceiro } from '../domain/financeiro.ts';
import { cadastrarParticipante, criarGrupo } from '../domain/grupos.ts';
import type { Despesa, Grupo, Sessao } from '../domain/modelos.ts';
import { encerrarSessao, iniciarSessao, registrarEntrada, registrarSaida } from '../domain/sessoes.ts';
import { normalizarInstante } from '../domain/validacoes.ts';

function objeto(valor: unknown): Record<string, unknown> {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new Error('Registro local inválido.');
  }
  return valor as Record<string, unknown>;
}

function texto(valor: unknown): string {
  if (typeof valor !== 'string') throw new Error('Texto inválido no armazenamento.');
  return valor;
}

function lista(valor: unknown): unknown[] {
  if (!Array.isArray(valor)) throw new Error('Lista inválida no armazenamento.');
  return valor;
}

function numero(valor: unknown): number {
  if (typeof valor !== 'number') throw new Error('Número inválido no armazenamento.');
  return valor;
}

function instante(valor: unknown): string {
  return normalizarInstante(texto(valor));
}

function lerDespesa(valor: unknown, grupoId: string): Despesa {
  const dado = objeto(valor);
  if (dado.grupoId !== grupoId || typeof dado.valorCentavos !== 'number') {
    throw new Error('Referência ou valor de despesa local inválido.');
  }
  return {
    id: texto(dado.id), grupoId, sessaoId: texto(dado.sessaoId),
    descricao: texto(dado.descricao), valorCentavos: dado.valorCentavos,
    ocorridaEm: instante(dado.ocorridaEm), pagadorId: texto(dado.pagadorId),
    consumidoresIds: lista(dado.consumidoresIds).map(texto),
    ...(dado.cotas === undefined ? {} : { cotas: lista(dado.cotas).map(numero) }),
    parcelas: lista(dado.parcelas).map((valorParcela) => {
      const parcela = objeto(valorParcela);
      if (typeof parcela.valorCentavos !== 'number') throw new Error('Parcela local inválida.');
      return { participanteId: texto(parcela.participanteId), valorCentavos: parcela.valorCentavos };
    }),
  };
}

type Evento = { em: string; prioridade: number; aplicar: (grupo: Grupo) => Grupo };

function restaurarSessao(grupo: Grupo, valor: unknown, despesas: readonly Despesa[]): Grupo {
  const dado = objeto(valor);
  const id = texto(dado.id);
  if (dado.grupoId !== grupo.id) throw new Error('Sessão local pertence a outro grupo.');
  let atualizado = iniciarSessao(grupo, { id, nome: texto(dado.nome), inicioEm: instante(dado.inicioEm) });
  const eventos: Evento[] = [];
  for (const valorPresenca of lista(dado.presencas)) {
    const presenca = objeto(valorPresenca);
    const participanteId = texto(presenca.participanteId);
    const entradaEm = instante(presenca.entradaEm);
    eventos.push({ em: entradaEm, prioridade: 1, aplicar: (g) => registrarEntrada(g, id, participanteId, entradaEm) });
    if (presenca.saidaEm !== null) {
      const saidaEm = instante(presenca.saidaEm);
      // Entrada no próprio instante do encerramento: quem fecha o intervalo é o encerramento.
      const fechadaPeloFim = saidaEm === entradaEm && dado.fimEm !== null && saidaEm === instante(dado.fimEm);
      if (!fechadaPeloFim) {
        eventos.push({ em: saidaEm, prioridade: 0, aplicar: (g) => registrarSaida(g, id, participanteId, saidaEm) });
      }
    }
  }
  for (const despesa of despesas.filter((item) => item.sessaoId === id)) {
    // Sem cotas gravadas é uma cota por pessoa, mesmo que hoje ela tenha acompanhante.
    const cotas = despesa.cotas ?? despesa.consumidoresIds.map(() => 1);
    eventos.push({ em: despesa.ocorridaEm, prioridade: 2, aplicar: (g) => registrarDespesa(g, { ...despesa, cotas }) });
  }
  // No mesmo instante, sair precede retornar. Parcelas são sempre as confirmadas.
  eventos.sort((a, b) => a.em.localeCompare(b.em) || a.prioridade - b.prioridade);
  for (const evento of eventos) atualizado = evento.aplicar(atualizado);
  if (dado.fimEm !== null) atualizado = encerrarSessao(atualizado, id, instante(dado.fimEm));
  return atualizado;
}

/** Reconstrói pelos contratos do domínio e rejeita corrupção, sem corrigir dívidas. */
export function restaurarGrupo(valor: unknown): Grupo {
  const dado = objeto(valor);
  let grupo = criarGrupo({ id: texto(dado.id), nome: texto(dado.nome) });
  for (const valorParticipante of lista(dado.participantes)) {
    const participante = objeto(valorParticipante);
    grupo = cadastrarParticipante(grupo, {
      id: texto(participante.id), nome: texto(participante.nome),
      ...(participante.acompanhantes === undefined ? {} : { acompanhantes: numero(participante.acompanhantes) }),
    });
  }
  const despesas = lista(dado.despesas).map((item) => lerDespesa(item, grupo.id));
  for (const sessao of lista(dado.sessoes)) grupo = restaurarSessao(grupo, sessao, despesas);
  if (grupo.despesas.length !== despesas.length) throw new Error('Despesa local sem sessão válida.');
  const confirmadas = new Map(grupo.despesas.map((item) => [item.id, item]));
  for (const despesa of despesas) {
    const confirmada = confirmadas.get(despesa.id);
    if (!confirmada || JSON.stringify(confirmada.parcelas) !== JSON.stringify(despesa.parcelas)) {
      throw new Error('Parcelas armazenadas inconsistentes. Os dados não foram alterados.');
    }
  }
  // Preserva a ordem original entre sessões, despesas e intervalos de presença.
  const sessoes = grupo.sessoes.map((sessao): Sessao => {
    const original = lista(dado.sessoes).map(objeto).find((item) => item.id === sessao.id)!;
    const presencas = lista(original.presencas).map((item) => {
      const p = objeto(item);
      return Object.freeze({
        participanteId: texto(p.participanteId), entradaEm: instante(p.entradaEm),
        saidaEm: p.saidaEm === null ? null : instante(p.saidaEm),
      });
    });
    return Object.freeze({ ...sessao, presencas: Object.freeze(presencas) });
  });
  const restaurado = Object.freeze({
    ...grupo, sessoes: Object.freeze(sessoes),
    despesas: Object.freeze(despesas.map((item) => confirmadas.get(item.id)!)),
  });
  calcularResumoFinanceiro(restaurado);
  return restaurado;
}
