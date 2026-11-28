import { StyleSheet, Text, View } from 'react-native';

import { LinhaPicotada } from '@/components/linha-picotada';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { tipografiaComanda } from '@/constants/fontes';
import { color, radius, space, typography } from '@/constants/racha';
import { formatarCentavos } from '@/features/valores';

/**
 * O número grande da tela, sempre com o escopo escrito (manual v2.0, p. 9):
 * lima para o total gasto, violeta para o total a acertar.
 */
export function TotalComanda({ rotulo, centavos, detalhe, tom }: {
  rotulo: string;
  centavos: number;
  detalhe: string;
  tom: 'gasto' | 'acertar';
}) {
  const acertar = tom === 'acertar';
  return <View accessible accessibilityLabel={`${rotulo}: ${formatarCentavos(centavos)}. ${detalhe}`}
    style={[estilos.caixa, acertar ? estilos.acertar : estilos.gasto]}>
    <Text style={[estilos.rotulo, acertar && estilos.rotuloClaro]}>{rotulo}</Text>
    <ValorDinheiro centavos={centavos} tamanho="hero" cor={acertar ? color.surface : color.ink} />
    <LinhaPicotada cor={acertar ? color.lilac : color.ink} />
    <Text style={[estilos.detalhe, acertar && estilos.claro]}>{detalhe}</Text>
  </View>;
}

const estilos = StyleSheet.create({
  caixa: { padding: space.lg, borderRadius: radius.card, gap: space.xs },
  gasto: { backgroundColor: color.highlight, borderWidth: 1, borderColor: color.ink },
  acertar: { backgroundColor: color.action },
  rotulo: { ...tipografiaComanda.rotuloMono, color: color.ink, textTransform: 'uppercase' },
  rotuloClaro: { color: color.highlight },
  detalhe: { ...typography.body, color: color.ink },
  claro: { color: color.surface },
});
