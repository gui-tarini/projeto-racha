import type { Grupo } from '@/domain/modelos';
import { formatarCentavos, formatarInstante } from '@/features/valores';

import { Secao, Texto } from './mobile';

export function ListaDespesas({ grupo, sessaoId }: { grupo: Grupo; sessaoId: string }) {
  const despesas = grupo.despesas.filter((item) => item.sessaoId === sessaoId);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <><Texto>Despesas confirmadas: {despesas.length}</Texto>
    {despesas.length === 0 ? <Texto>Nenhuma despesa nesta sessão.</Texto> : [...despesas].reverse().map((despesa) => <Secao key={despesa.id} titulo={despesa.descricao}>
      <Texto>{formatarCentavos(despesa.valorCentavos)} · pago por {nome(despesa.pagadorId)}</Texto>
      <Texto>{formatarInstante(despesa.ocorridaEm)}</Texto>
      {despesa.parcelas.map((parcela) => <Texto key={parcela.participanteId}>{nome(parcela.participanteId)}: {formatarCentavos(parcela.valorCentavos)}</Texto>)}
    </Secao>)}
  </>;
}
