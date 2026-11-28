import { obterParticipante } from './grupos.ts';
import type { Despesa, Grupo, ResumoParticipante, SugestaoTransferencia } from './modelos.ts';
import { calcularRateioDespesa } from './rateio-despesa.ts';
import { obterSessao } from './sessoes.ts';
import { somarCentavos } from './validacoes.ts';

function validarDespesaFinanceira(grupo: Grupo, despesa: Despesa): void {
  if (despesa.grupoId !== grupo.id) throw new Error('Não é permitido misturar despesas de grupos.');
  obterSessao(grupo, despesa.sessaoId);
  obterParticipante(grupo, despesa.pagadorId);
  const { parcelas: esperadas } = calcularRateioDespesa(despesa.valorCentavos, despesa.consumidoresIds, despesa.rateio);
  if (esperadas.length !== despesa.parcelas.length) throw new Error('Parcelas inconsistentes.');
  esperadas.forEach((parcela, indice) => {
    obterParticipante(grupo, parcela.participanteId);
    const registrada = despesa.parcelas[indice];
    if (registrada.participanteId !== parcela.participanteId || registrada.valorCentavos !== parcela.valorCentavos) {
      throw new Error('Parcelas inconsistentes com o rateio confirmado.');
    }
  });
}

export function calcularResumoFinanceiro(grupo: Grupo): readonly ResumoParticipante[] {
  const totais = new Map<string, { participanteId: string; pagoCentavos: number; consumoCentavos: number }>();
  for (const participante of grupo.participantes) {
    obterParticipante(grupo, participante.id);
    if (totais.has(participante.id)) throw new Error('ID de participante duplicado.');
    totais.set(participante.id, { participanteId: participante.id, pagoCentavos: 0, consumoCentavos: 0 });
  }
  const despesasIds = new Set<string>();
  let totalDespesas = 0;
  for (const despesa of grupo.despesas) {
    if (despesasIds.has(despesa.id)) throw new Error('ID de despesa duplicado.');
    despesasIds.add(despesa.id);
    validarDespesaFinanceira(grupo, despesa);
    totalDespesas = somarCentavos(totalDespesas, despesa.valorCentavos);
    const pagador = totais.get(despesa.pagadorId)!;
    pagador.pagoCentavos = somarCentavos(pagador.pagoCentavos, despesa.valorCentavos);
    for (const parcela of despesa.parcelas) {
      const consumidor = totais.get(parcela.participanteId)!;
      consumidor.consumoCentavos = somarCentavos(consumidor.consumoCentavos, parcela.valorCentavos);
    }
  }
  const resumo = [...totais.values()].map((item) => Object.freeze({
    ...item, saldoCentavos: somarCentavos(item.pagoCentavos, -item.consumoCentavos),
  }));
  const somaSaldos = resumo.reduce((total, item) => somarCentavos(total, item.saldoCentavos), 0);
  const somaConsumo = resumo.reduce((total, item) => somarCentavos(total, item.consumoCentavos), 0);
  const somaPago = resumo.reduce((total, item) => somarCentavos(total, item.pagoCentavos), 0);
  if (somaSaldos !== 0 || somaConsumo !== totalDespesas || somaPago !== totalDespesas) {
    throw new Error('Os valores financeiros não foram conservados.');
  }
  return Object.freeze(resumo);
}

/** Sugestões determinísticas por ordem de cadastro, sem executar pagamentos. */
export function sugerirAcertos(grupo: Grupo): readonly SugestaoTransferencia[] {
  const resumo = calcularResumoFinanceiro(grupo);
  const devedores = resumo.filter((item) => item.saldoCentavos < 0)
    .map((item) => ({ id: item.participanteId, restante: -item.saldoCentavos }));
  const credores = resumo.filter((item) => item.saldoCentavos > 0)
    .map((item) => ({ id: item.participanteId, restante: item.saldoCentavos }));
  const transferencias: SugestaoTransferencia[] = [];
  let devedor = 0;
  let credor = 0;
  while (devedor < devedores.length && credor < credores.length) {
    const origem = devedores[devedor];
    const destino = credores[credor];
    const valorCentavos = Math.min(origem.restante, destino.restante);
    transferencias.push(Object.freeze({
      grupoId: grupo.id,
      deParticipanteId: origem.id,
      paraParticipanteId: destino.id,
      valorCentavos,
    }));
    origem.restante -= valorCentavos;
    destino.restante -= valorCentavos;
    if (origem.restante === 0) devedor++;
    if (destino.restante === 0) credor++;
  }
  return Object.freeze(transferencias);
}
