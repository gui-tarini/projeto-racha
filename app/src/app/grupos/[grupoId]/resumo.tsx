import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';

import { cores, estilos, EstadoDados, Pagina, Secao, Texto, Titulo } from '@/components/mobile';
import { calcularResumoFinanceiro, sugerirAcertos } from '@/domain/financeiro';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { formatarCentavos } from '@/features/valores';

function ResumoGrupo({ grupo }: { grupo: Grupo }) {
  const resumo = calcularResumoFinanceiro(grupo);
  const acertos = sugerirAcertos(grupo);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <Pagina><Titulo>{grupo.nome}</Titulo><Texto>Resumo de todas as sessões deste grupo. Pagamentos informados são os valores pagos nas despesas, sem quitações posteriores.</Texto>
    {resumo.length === 0 ? <Texto>Cadastre participantes e despesas para acompanhar os saldos.</Texto>
      : resumo.map((item) => <Secao key={item.participanteId} titulo={nome(item.participanteId)}>
        <Texto>Pagou: {formatarCentavos(item.pagoCentavos)}</Texto><Texto>Consumiu: {formatarCentavos(item.consumoCentavos)}</Texto>
        <Text style={[estilos.texto, { fontWeight: '700', color: item.saldoCentavos > 0 ? cores.receber : item.saldoCentavos < 0 ? cores.erro : cores.secundario }]}>
          {item.saldoCentavos > 0 ? `A receber: ${formatarCentavos(item.saldoCentavos)}`
            : item.saldoCentavos < 0 ? `A pagar: ${formatarCentavos(-item.saldoCentavos)}` : 'Saldo zerado'}
        </Text>
      </Secao>)}
    <Secao titulo="Sugestões de acerto"><Texto>Estas sugestões não executam pagamentos nem registram quitações.</Texto>
      {acertos.length === 0 ? <Texto>Nenhuma transferência necessária com os registros atuais.</Texto>
        : acertos.map((item, indice) => <Texto key={indice}>{nome(item.deParticipanteId)} → {nome(item.paraParticipanteId)}: {formatarCentavos(item.valorCentavos)}</Texto>)}
    </Secao>
  </Pagina>;
}

export default function ResumoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <ResumoGrupo grupo={grupo} /> : <Pagina><Texto>Grupo não encontrado.</Texto></Pagina>;
}
