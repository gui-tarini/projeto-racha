import { Pressable, StyleSheet, Text, View } from 'react-native';

import { comanda } from '@/constants/comanda';
import { color, radius, space, typography } from '@/constants/racha';

/** Atalho da Home para outra área. Dois lado a lado; com fonte ampliada, empilham. */
export function AtalhoSecao({ titulo, detalhe, onPress }: { titulo: string; detalhe: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [estilos.atalho, pressed && estilos.pressionado]}>
    <View>
      <Text style={estilos.titulo}>{titulo}</Text>
      <Text style={estilos.detalhe}>{detalhe}</Text>
    </View>
  </Pressable>;
}

const estilos = StyleSheet.create({
  atalho: {
    flexGrow: 1, flexBasis: 150, minHeight: comanda.alvoMinimo, justifyContent: 'center', padding: space.lg,
    borderRadius: radius.button, borderWidth: 1, borderColor: color.outline, backgroundColor: color.surface,
  },
  titulo: { ...typography.body, fontWeight: '700', color: color.action },
  detalhe: { ...typography.meta, color: color.muted },
  pressionado: { backgroundColor: color.selected },
});
