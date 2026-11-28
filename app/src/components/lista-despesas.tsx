import { StyleSheet, Text, View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { LinhaValor, Texto, TituloLista } from '@/components/mobile';
import { color, space, typography } from '@/constants/racha';
import type { Grupo } from '@/domain/modelos';
import { formatarCentavos, formatarInstante } from '@/features/valores';

/** Um recibo por despesa: total e quem pagou à vista; quem consumiu ao abrir. */
export function ListaDespesas({ grupo, sessaoId }: { grupo: Grupo; sessaoId: string }) {
  const despesas = grupo.despesas.filter((item) => item.sessaoId === sessaoId);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <View style={estilos.lista}>
    <TituloLista>O que já rolou</TituloLista>
    {despesas.length === 0 ? <Texto>Nenhuma despesa ainda. Lançou a primeira, ela aparece aqui.</Texto>
      // A mais recente vem primeiro e já aberta, para conferir o que acabou de ser lançado.
      : [...despesas].reverse().map((despesa, indice) => <ComandaExpansivel key={despesa.id} abertaInicial={indice === 0}
        rotulo={`Despesa ${String(despesas.length - indice).padStart(2, '0')}`} titulo={despesa.descricao}
        resumo={<>
          <Text style={estilos.total}>{formatarCentavos(despesa.valorCentavos)}</Text>
          <Text style={estilos.pagador}>{nome(despesa.pagadorId)} pagou · {despesa.consumidoresIds.length} {despesa.consumidoresIds.length === 1 ? 'consumiu' : 'racharam'}</Text>
        </>}>
        {despesa.parcelas.map((parcela) => <LinhaValor key={parcela.participanteId}
          titulo={`${nome(parcela.participanteId)} consumiu`} centavos={parcela.valorCentavos} />)}
        <Text style={estilos.horario}>{formatarInstante(despesa.ocorridaEm)}</Text>
      </ComandaExpansivel>)}
  </View>;
}

const estilos = StyleSheet.create({
  lista: { gap: space.md },
  total: { ...typography.amount, color: color.ink },
  pagador: { ...typography.body, fontWeight: '600', color: color.ink },
  horario: { ...typography.label, fontWeight: '400', color: color.muted },
});
