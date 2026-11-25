import { obterParticipante } from './grupos.ts';
import type { Despesa, Grupo } from './modelos.ts';
import { ratearIgualmente } from './rateio-igualitario.ts';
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
  // O motor existente concentra a validação do valor e da lista de consumidores.
  const parcelas = ratearIgualmente(dados.valorCentavos, dados.consumidoresIds);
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
    parcelas: Object.freeze(parcelas.map((parcela) => Object.freeze(parcela))),
  });
  return Object.freeze({ ...grupo, despesas: Object.freeze([...grupo.despesas, despesa]) });
}
