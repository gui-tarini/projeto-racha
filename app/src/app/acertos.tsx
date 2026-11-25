import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Botao, Cartao, LinhaValor, Resumo, Tela, styles } from '@/components/racha-ui';
import { useAcertos } from '@/features/sessao-racha';

export default function AcertosScreen() {
  const router = useRouter();
  const { acertos, totais } = useAcertos();

  return (
    <Tela titulo="Acertos" detalhe="Veja quem tem valor a acertar." rodape={
      <Botao texto="Voltar à sessão" onPress={() => router.dismissTo('/')} />
    }>
      {Array.from(totais, ([pessoa, centavos]) => {
        const quantidade = acertos.filter(acerto => acerto.quemRecebe === pessoa).length;
        return (
          <Resumo key={pessoa} pessoa={pessoa} centavos={centavos} positivo>
            <Text style={styles.positiveText}>
              {quantidade} {quantidade === 1 ? 'acerto pendente' : 'acertos pendentes'}
            </Text>
          </Resumo>
        );
      })}
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Quem paga a quem</Text>
        {acertos.length === 0 && <Text style={styles.body}>Ainda não há acertos pendentes.</Text>}
        {acertos.map(({ despesa, quemPaga, quemRecebe, valorCentavos, partes }) => (
          <Cartao key={`${despesa.id}-${quemPaga}`}>
            <LinhaValor
              titulo={`${quemPaga} paga a ${quemRecebe}`}
              detalhe={`${despesa.descricao} · ${partes.length === 1 ? 'Parte de' : 'Partes de'} ${partes.join(' e ')}`}
              centavos={valorCentavos}
            />
          </Cartao>
        ))}
      </View>
    </Tela>
  );
}
