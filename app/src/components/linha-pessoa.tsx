import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { SeloAcompanhante, textoAcompanhantes } from '@/components/selo-acompanhante';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { color, space, typography } from '@/constants/racha';
import { formatarCentavos } from '@/features/valores';

/** Parte de uma pessoa num recibo: avatar, nome, sinal de acompanhante e valor. */
export function LinhaPessoa({ nome, centavos, dependente = false, acompanhantes = 0, leitura = nome }: {
  nome: string;
  centavos: number;
  dependente?: boolean;
  acompanhantes?: number;
  /** Frase do leitor de tela quando só o nome não basta. */
  leitura?: string;
}) {
  const sinal = acompanhantes > 0 ? `, ${textoAcompanhantes(acompanhantes)}` : '';
  return <View accessible accessibilityLabel={`${leitura}${sinal}: ${formatarCentavos(centavos)}`} style={estilos.linha}>
    <Avatar nome={nome} dependente={dependente} />
    <View style={estilos.identificacao}>
      <Text style={estilos.nome}>{nome}</Text>
      <SeloAcompanhante quantidade={acompanhantes} />
    </View>
    <ValorDinheiro centavos={centavos} style={estilos.valor} />
  </View>;
}

const estilos = StyleSheet.create({
  // Com texto ampliado, o valor desce para a linha de baixo em vez de espremer o nome.
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  identificacao: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  nome: { ...typography.body, color: color.ink },
  valor: { marginLeft: 'auto', textAlign: 'right' },
});
