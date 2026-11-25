import { ratearIgualmente } from './rateio-igualitario.ts';

export type Despesa = {
  id: number;
  descricao: string;
  totalCentavos: number;
  pagador: string;
  consumidores: string[];
  partesAssumidas: Partial<Record<string, string>>;
};

export function calcularAcertosDaDespesa(despesa: Despesa) {
  const parcelas = ratearIgualmente(despesa.totalCentavos, despesa.consumidores);
  const porResponsavel = new Map<string, { valorCentavos: number; partes: string[] }>();

  for (const { participanteId, valorCentavos } of parcelas) {
    const responsavel = despesa.partesAssumidas[participanteId] ?? participanteId;
    if (responsavel === despesa.pagador || valorCentavos === 0) continue;

    const acerto = porResponsavel.get(responsavel) ?? { valorCentavos: 0, partes: [] };
    acerto.valorCentavos += valorCentavos;
    acerto.partes.push(participanteId);
    porResponsavel.set(responsavel, acerto);
  }

  return Array.from(porResponsavel, ([quemPaga, acerto]) => ({
    quemPaga,
    quemRecebe: despesa.pagador,
    ...acerto,
  }));
}
