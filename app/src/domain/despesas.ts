import { obterParticipante } from './grupos.ts';
import type { Despesa, Grupo } from './modelos.ts';
import { ratearPorCotas } from './rateio-igualitario.ts';
import { consultarPresentes, obterSessao, validarOperacaoNaSessao } from './sessoes.ts';
import { normalizarInstante, somarCentavos, validarTexto } from './validacoes.ts';

export type NovaDespesa = Readonly<{
  id: string;
  sessaoId: string;
  descricao: string;
  valorCentavos: number;
  ocorridaEm: string;
  pagadorId: string;
  consumidoresIds: readonly string[];
  /** Exceção só desta despesa. Omitido: usa os acompanhantes de cada pessoa. */
  cotas?: readonly number[];
}>;

export function sugerirConsumidores(grupo: Grupo, sessaoId: string, ocorridaEm: string): readonly string[] {
  return Object.freeze(consultarPresentes(grupo, sessaoId, ocorridaEm).map((item) => item.id));
}

/** Só confirma após receber uma seleção explícita; sugestão não é consumo. */
export function registrarDespesa(grupo: Grupo, dados: NovaDespesa): Grupo {
  validarTexto(dados.id, 'ID da despesa');
  validarTexto(dados.descricao, 'Descrição');
  if (grupo.despesas.some((item) => item.id === dados.id)) throw new Error('ID de despesa duplicado.');
  const sessao = obterSessao(grupo, dados.sessaoId);
  const ocorridaEm = normalizarInstante(dados.ocorridaEm);
  validarOperacaoNaSessao(grupo, sessao, ocorridaEm);
  obterParticipante(grupo, dados.pagadorId);
  if (!Array.isArray(dados.consumidoresIds)) throw new TypeError('Os participantes devem ser uma lista de IDs.');
  const cotas = dados.cotas ?? dados.consumidoresIds.map((id) => 1 + (obterParticipante(grupo, id).acompanhantes ?? 0));
  // O motor de rateio concentra a validação do valor, dos consumidores e das cotas.
  const parcelas = ratearPorCotas(dados.valorCentavos, dados.consumidoresIds, cotas);
  for (const parcela of parcelas) obterParticipante(grupo, parcela.participanteId);
  grupo.despesas.reduce((total, despesa) => somarCentavos(total, despesa.valorCentavos), dados.valorCentavos);
  const despesa: Despesa = Object.freeze({
    id: dados.id,
    grupoId: grupo.id,
    sessaoId: sessao.id,
    descricao: dados.descricao,
    valorCentavos: dados.valorCentavos,
    ocorridaEm,
    pagadorId: dados.pagadorId,
    consumidoresIds: Object.freeze([...dados.consumidoresIds]),
    ...(cotas.some((quantidade) => quantidade !== 1) ? { cotas: Object.freeze([...cotas]) } : {}),
    parcelas: Object.freeze(parcelas.map((parcela) => Object.freeze(parcela))),
  });
  return Object.freeze({ ...grupo, despesas: Object.freeze([...grupo.despesas, despesa]) });
}
