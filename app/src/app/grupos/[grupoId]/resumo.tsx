import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPicotada } from '@/components/linha-picotada';
import { EstadoDados, LinhaValor, Pagina, Saldo, Texto, TituloLista } from '@/components/mobile';
import { TotalComanda } from '@/components/total-comanda';
import { color, space, typography } from '@/constants/racha';
import { calcularResumoFinanceiro, sugerirAcertos } from '@/domain/financeiro';
import type { Grupo, SugestaoTransferencia } from '@/domain/modelos';
import { somarCentavos } from '@/domain/validacoes';
import { useGrupos } from '@/features/grupos-contexto';
import { formatarCentavos } from '@/features/valores';

/** Uma sugestão por linha: quem paga, para quem e quanto. */
function LinhaAcerto({ de, para, centavos }: { de: string; para: string; centavos: number }) {
  return <View accessible accessibilityLabel={`${de} paga ${formatarCentavos(centavos)} a ${para}`} style={estilos.linha}>
    <Avatar nome={de} />
    <Text style={estilos.nome}>{de} paga a {para}</Text>
    <Text style={estilos.quanto}>{formatarCentavos(centavos)}</Text>
  </View>;
}

function Acertos({ acertos, nome }: { acertos: readonly SugestaoTransferencia[]; nome: (id: string) => string }) {
  const total = acertos.reduce((soma, item) => somarCentavos(soma, item.valorCentavos), 0);
  const recebem = new Set(acertos.map((item) => item.paraParticipanteId)).size;
  return <>
    <TotalComanda tom="acertar" rotulo="Total a acertar" centavos={total}
      detalhe={`${acertos.length} ${acertos.length === 1 ? 'sugestão' : 'sugestões'} · ${recebem} ${recebem === 1 ? 'pessoa recebe' : 'pessoas recebem'}`} />
    <View style={estilos.bloco}>
      <TituloLista>Quem paga a quem</TituloLista>
      {acertos.length === 0 ? <Texto>Nada a acertar com os lançamentos de agora.</Texto>
        : <SuperficieComanda>
          {acertos.map((item, indice) => <View key={`${item.deParticipanteId}->${item.paraParticipanteId}`}>
            {indice > 0 ? <LinhaPicotada /> : null}
            <LinhaAcerto de={nome(item.deParticipanteId)} para={nome(item.paraParticipanteId)} centavos={item.valorCentavos} />
          </View>)}
        </SuperficieComanda>}
      <Texto>São só sugestões: o Racha não faz pagamentos nem marca nada como quitado.</Texto>
    </View>
  </>;
}

function ResumoGrupo({ grupo }: { grupo: Grupo }) {
  const resumo = calcularResumoFinanceiro(grupo);
  const acertos = sugerirAcertos(grupo);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <Pagina>
    <CabecalhoComanda rotulo="Todas as sessões" titulo="Acertos do grupo"><Texto>{grupo.nome}</Texto></CabecalhoComanda>
    {grupo.despesas.length === 0
      ? <Texto>Ainda sem despesas. Lance a primeira em uma sessão para ver quem acerta com quem.</Texto>
      : <Acertos acertos={acertos} nome={nome} />}
    {resumo.length === 0 ? <Texto>Cadastre a galera para acompanhar os saldos.</Texto>
      : <View style={estilos.bloco}>
        <TituloLista>A conta de cada pessoa</TituloLista>
        {resumo.map((item) => <SuperficieComanda key={item.participanteId}>
          <View style={estilos.linha}>
            <Avatar nome={nome(item.participanteId)} />
            <Text accessibilityRole="header" style={estilos.nome}>{nome(item.participanteId)}</Text>
          </View>
          <LinhaValor titulo={`${nome(item.participanteId)} pagou`} centavos={item.pagoCentavos} />
          <LinhaValor titulo={`${nome(item.participanteId)} consumiu`} centavos={item.consumoCentavos} />
          <LinhaPicotada />
          <Saldo participante={nome(item.participanteId)} centavos={item.saldoCentavos} compacto />
        </SuperficieComanda>)}
      </View>}
  </Pagina>;
}

export default function ResumoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <ResumoGrupo grupo={grupo} /> : <Pagina><Texto>Grupo não encontrado.</Texto></Pagina>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.md },
  // Com texto ampliado, o valor desce para a linha de baixo em vez de espremer os nomes.
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  nome: { ...typography.body, fontWeight: '700', color: color.ink, flexGrow: 1, flexShrink: 1 },
  quanto: { ...typography.body, fontWeight: '700', fontVariant: ['tabular-nums'], color: color.ink, marginLeft: 'auto' },
});
