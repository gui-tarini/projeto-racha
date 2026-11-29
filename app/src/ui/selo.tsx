import { StyleSheet, Text, View } from 'react-native';

import { color, ESCALA_MAXIMA, radius, space } from '@/ui/tema';

/**
 * Carimbo tracejado e torto, só para o que está bom ou resolvido ("Acertado").
 * Dívida em aberto não ganha carimbo.
 */
export function Selo({ texto }: { texto: string }) {
  return <View style={estilos.selo}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.titulo} style={estilos.texto}>{texto.toUpperCase()}</Text>
  </View>;
}

const estilos = StyleSheet.create({
  selo: {
    alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.field,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.positive, transform: [{ rotate: '-4deg' }],
  },
  texto: { fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 0.3, color: color.positive },
});
