import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPicotada } from '@/components/linha-picotada';
import { EstadoDados, LinhaValor, Pagina, Saldo, Texto, TituloLista } from '@/components/mobile';
import { acompanhantesNasContas } from '@/components/pessoas';
import { SeloAcompanhante, textoAcompanhantes } from '@/components/selo-acompanhante';
import { TotalComanda } from '@/components/total-comanda';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { color, space, typography } from '@/constants/racha';
import { calcularResumoFinanceiro, sugerirAcertos } from '@/domain/financeiro';
import type { Grupo, SugestaoTransferencia } from '@/domain/modelos';
import { somarCentavos } from '@/domain/validacoes';
import { useGrupos } from '@/features/grupos-contexto';
import { formatarCentavos } from '@/features/valores';

/** Uma sugestão por linha: quem paga, para quem e quanto. */
function LinhaAcerto({ de, para, centavos, acompanhantes }: { de: string; para: string; centavos: number; acompanhantes: number }) {
  const inclui = acompanhantes > 0 ? `, ${de} ${textoAcompanhantes(acompanhantes)}` : '';
  return <View accessible accessibilityLabel={`${de} paga ${formatarCentavos(centavos)} a ${para}${inclui}`} style={estilos.linha}>
    <Avatar nome={de} />
    <View style={estilos.identificacao}>
      <Text style={estilos.nome}>{de} paga a {para}</Text>
      <SeloAcompanhante quantidade={acompanhantes} />
    </View>
    <ValorDinheiro centavos={centavos} style={estilos.quanto} />
  </View>;
}

function Acertos({ grupo, acertos }: { grupo: Grupo; acertos: readonly SugestaoTransferencia[] }) {
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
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
            <LinhaAcerto de={nome(item.deParticipanteId)} para={nome(item.paraParticipanteId)} centavos={item.valorCentavos}
              acompanhantes={acompanhantesNasContas(grupo.despesas, item.deParticipanteId)} />
          </View>)}
        </SuperficieComanda>}
      <Texto>Só sugestões: nada é pago nem quitado.</Texto>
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
      : <Acertos grupo={grupo} acertos={acertos} />}
    {resumo.length === 0 ? <Texto>Cadastre a galera para acompanhar os saldos.</Texto>
      : <View style={estilos.bloco}>
        <TituloLista>A conta de cada pessoa</TituloLista>
        <SuperficieComanda>
          {resumo.map((item, indice) => <View key={item.participanteId} style={estilos.conta}>
            {indice > 0 ? <LinhaPicotada /> : null}
            <Saldo participante={nome(item.participanteId)}
              acompanhantes={acompanhantesNasContas(grupo.despesas, item.participanteId)} centavos={item.saldoCentavos} />
            <LinhaValor titulo="Pagou" leitura={`${nome(item.participanteId)} pagou`} centavos={item.pagoCentavos} />
            <LinhaValor titulo="Consumiu" leitura={`${nome(item.participanteId)} consumiu`} centavos={item.consumoCentavos} />
          </View>)}
        </SuperficieComanda>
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
  conta: { gap: space.xs },
  // Com texto ampliado, o valor desce para a linha de baixo em vez de espremer os nomes.
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  identificacao: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  nome: { ...typography.body, fontWeight: '700', color: color.ink },
  quanto: { marginLeft: 'auto' },
});
