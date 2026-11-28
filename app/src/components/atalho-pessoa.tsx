import { Pressable, StyleSheet, Text } from 'react-native';

import { comanda } from '@/constants/comanda';
import { color, radius, space, typography } from '@/constants/racha';

/** Um toque, uma pessoa adicionada. Contorno tracejado: ainda não está no rolê. */
export function AtalhoPessoa({ titulo, leitura, desabilitado = false, onPress }: {
  titulo: string;
  /** O que o toque faz, para o leitor de tela. */
  leitura: string;
  desabilitado?: boolean;
  onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={leitura} accessibilityState={{ disabled: desabilitado }}
    disabled={desabilitado} onPress={onPress}
    style={({ pressed }) => [estilos.atalho, pressed && estilos.pressionado, desabilitado && estilos.desabilitado]}>
    <Text style={estilos.texto}>+ {titulo}</Text>
  </Pressable>;
}

const estilos = StyleSheet.create({
  atalho: {
    minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, maxWidth: '100%', justifyContent: 'center',
    paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.button,
    borderWidth: 1, borderStyle: 'dashed', borderColor: color.action, backgroundColor: color.surface,
  },
  texto: { ...typography.body, fontWeight: '600', color: color.action },
  pressionado: { backgroundColor: color.selected },
  desabilitado: { opacity: 0.5 },
});
