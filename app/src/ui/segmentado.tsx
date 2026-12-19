import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ALVO, color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

/** Alterna entre visões da mesma tela. A escolhida ganha fundo branco. */
export function Segmentado<T extends string>({ opcoes, valor, onChange }: {
  opcoes: readonly Readonly<{ valor: T; rotulo: string }>[];
  valor: T;
  onChange: (valor: T) => void;
}) {
  return <View accessibilityRole="tablist" style={estilos.trilho}>
    {opcoes.map((opcao) => {
      const ligado = opcao.valor === valor;
      return <Pressable key={opcao.valor} accessibilityRole="tab" accessibilityState={{ selected: ligado }}
        onPress={() => onChange(opcao.valor)} style={[estilos.opcao, ligado && estilos.ligada]}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.titulo}
          style={[typography.label, estilos.texto, { color: ligado ? color.action : color.muted }]}>{opcao.rotulo}</Text>
      </Pressable>;
    })}
  </View>;
}

const estilos = StyleSheet.create({
  trilho: { flexDirection: 'row', padding: space.xs, gap: space.xs, borderRadius: radius.button, backgroundColor: color.selected },
  opcao: {
    flex: 1, minWidth: ALVO, minHeight: ALVO, alignItems: 'center', justifyContent: 'center',
    padding: space.xs, borderWidth: 1, borderColor: 'transparent', borderRadius: radius.field,
  },
  texto: { textAlign: 'center', flexShrink: 1 },
  ligada: { backgroundColor: color.surface, borderColor: color.outline },
});
