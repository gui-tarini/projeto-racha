import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Botao, Cartao, LinhaValor, Resumo, Tela, styles } from '@/components/racha-ui';
import { nomeSessao, participantes, useAcertos, useSessao } from '@/features/sessao-racha';

export default function SessaoScreen() {
  const router = useRouter();
  const { despesas } = useSessao();
  const { totais } = useAcertos();

  return (
    <Tela
      titulo={nomeSessao}
      marca
      detalhe={`Sessão de exemplo · ${participantes.length} participantes`}
      rodape={<Botao texto="Nova despesa" onPress={() => router.push('/despesa')} />}
    >
      {Array.from(totais, ([pessoa, centavos], indice) => (
        <Resumo key={pessoa} pessoa={pessoa} centavos={centavos}>
          {indice === 0 && <Botao texto="Ver acertos" destaque onPress={() => router.push('/acertos')} />}
        </Resumo>
      ))}
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Despesas</Text>
        {despesas.length === 0 && <Text style={styles.body}>Ainda não há despesas nesta sessão.</Text>}
        {despesas.map(despesa => (
          <Cartao key={despesa.id} onPress={() => router.push({
            pathname: '/despesa', params: { id: String(despesa.id) },
          })}>
            <LinhaValor
              titulo={despesa.descricao}
              detalhe={`${despesa.pagador} pagou · ${despesa.consumidores.length} ${despesa.consumidores.length === 1 ? 'consumidor' : 'consumidores'}`}
              centavos={despesa.totalCentavos}
            />
          </Cartao>
        ))}
      </View>
    </Tela>
  );
}
