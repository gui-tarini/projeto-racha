import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { comanda } from '@/constants/comanda';
import { color, space } from '@/constants/racha';

/**
 * Linha de perfuração que separa o total das parcelas. Os traços são desenhados
 * um a um para manter a medida 4/4 do manual, que `borderStyle: 'dashed'` não permite.
 * Puramente decorativa: fica escondida dos leitores de tela.
 */
export function LinhaPicotada({ cor = color.outline, style }: { cor?: string; style?: StyleProp<ViewStyle> }) {
  const [largura, setLargura] = useState(0);
  const { traco, vao } = comanda.picotado;
  const quantidade = Math.floor((largura + vao) / (traco + vao));
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    onLayout={(evento) => setLargura(evento.nativeEvent.layout.width)} style={[estilos.linha, style]}>
    {Array.from({ length: quantidade }, (_, indice) => (
      <View key={indice} style={{ width: traco, height: 1, backgroundColor: cor }} />
    ))}
  </View>;
}

const estilos = StyleSheet.create({
  linha: {
    flexDirection: 'row', alignSelf: 'stretch', overflow: 'hidden',
    height: 1, gap: comanda.picotado.vao, marginVertical: space.sm,
  },
});
