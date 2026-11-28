import { obterParticipante } from './grupos.ts';
import type { Despesa, Grupo, RateioDespesa } from './modelos.ts';
import { calcularRateioDespesa } from './rateio-despesa.ts';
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
  /** Omitir mantém as chamadas antigas como rateio igualitário. */
  rateio?: RateioDespesa;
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
  const { rateio, parcelas } = calcularRateioDespesa(dados.valorCentavos, dados.consumidoresIds, dados.rateio);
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
    rateio,
    parcelas: Object.freeze(parcelas.map((parcela) => Object.freeze(parcela))),
  });
  return Object.freeze({ ...grupo, despesas: Object.freeze([...grupo.despesas, despesa]) });
}
