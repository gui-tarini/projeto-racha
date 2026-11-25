import type { Grupo } from '@/domain/modelos';
import { formatarInstante } from '@/features/valores';

import { LinhaValor, Secao, Texto } from './mobile';

export function ListaDespesas({ grupo, sessaoId }: { grupo: Grupo; sessaoId: string }) {
  const despesas = grupo.despesas.filter((item) => item.sessaoId === sessaoId);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <><Texto>Despesas · {despesas.length}</Texto>
    {despesas.length === 0 ? <Texto>Ainda não há despesas nesta sessão.</Texto> : [...despesas].reverse().map((despesa) => <Secao key={despesa.id} titulo={despesa.descricao}>
      <LinhaValor titulo={`Total de ${despesa.descricao}`} centavos={despesa.valorCentavos} destaque />
      <Texto>{nome(despesa.pagadorId)} pagou · {despesa.consumidoresIds.length} {despesa.consumidoresIds.length === 1 ? 'consumidor' : 'consumidores'}</Texto>
      <Texto>{formatarInstante(despesa.ocorridaEm)}</Texto>
      {despesa.parcelas.map((parcela) => <LinhaValor key={parcela.participanteId} titulo={`${nome(parcela.participanteId)} consumiu`} centavos={parcela.valorCentavos} />)}
    </Secao>)}
  </>;
}
