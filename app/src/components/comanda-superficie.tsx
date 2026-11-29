import type { ReactNode } from 'react';
import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { comanda } from '@/constants/comanda';
import { color, radius, space } from '@/constants/racha';

/** Borda inferior "arrancada do bloco": pontas na cor do próprio papel. */
function Serrilhado({ cor }: { cor: string }) {
  const [largura, setLargura] = useState(0);
  const { dente } = comanda.serrilhado;
  // Quadrado girado em 45°, cuja diagonal é a largura do dente.
  const lado = dente / Math.SQRT2;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    onLayout={(evento) => setLargura(evento.nativeEvent.layout.width)} style={estilos.serrilhado}>
    {Array.from({ length: Math.floor(largura / dente) }, (_, indice) => (
      <View key={indice} style={{ width: dente, alignItems: 'center' }}>
        <View style={{ width: lado, height: lado, marginTop: -lado / 2, backgroundColor: cor, transform: [{ rotate: '45deg' }] }} />
      </View>
    ))}
  </View>;
}

/**
 * Papel da comanda, em duas formas vistas no manual:
 * - recibo (padrão): contorno tinta e deslocamento de 2 × 3;
 * - serrilhado: destaque com a borda inferior rasgada, sem sombra.
 * Se `corPapel` for escura, quem usa o componente define a cor clara do texto.
 */
export function SuperficieComanda({ children, corPapel = color.surface, serrilhado = false, style }: {
  children: ReactNode;
  corPapel?: string;
  serrilhado?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={style}>
    <View style={[estilos.papel, !serrilhado && [estilos.recibo, comanda.sombra], { backgroundColor: corPapel }]}>
      {children}
    </View>
    {serrilhado && <Serrilhado cor={corPapel} />}
  </View>;
}

const estilos = StyleSheet.create({
  papel: { borderRadius: radius.receipt, padding: space.lg, gap: space.md },
  recibo: { borderWidth: 1, borderColor: color.ink },
  serrilhado: {
    flexDirection: 'row', justifyContent: 'center', overflow: 'hidden',
    height: comanda.serrilhado.dente / 2, marginHorizontal: radius.receipt,
  },
});
