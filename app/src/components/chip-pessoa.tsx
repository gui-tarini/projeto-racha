import { Pressable, StyleSheet, Text } from 'react-native';

import { Avatar } from '@/components/avatar';
import { comanda } from '@/constants/comanda';
import { color, radius, space, typography } from '@/constants/racha';

/** Escolha de uma única pessoa, como em "Quem pagou?". */
export function ChipPessoa({ nome, selecionado, desabilitado = false, onPress }: {
  nome: string;
  selecionado: boolean;
  /** Bloqueia o toque, por exemplo enquanto grava. */
  desabilitado?: boolean;
  onPress: () => void;
}) {
  return <Pressable accessibilityRole="radio" accessibilityLabel={nome}
    accessibilityState={{ checked: selecionado, disabled: desabilitado }} disabled={desabilitado} onPress={onPress}
    style={({ pressed }) => [estilos.chip, selecionado && estilos.selecionado, pressed && estilos.pressionado, desabilitado && estilos.desabilitado]}>
    <Avatar nome={nome} />
    <Text style={estilos.nome}>{nome}{selecionado ? ' ✓' : ''}</Text>
  </Pressable>;
}

const estilos = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%',
    minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, paddingVertical: space.xs,
    paddingLeft: space.xs, paddingRight: space.md,
    borderRadius: radius.button, borderWidth: 1, borderColor: color.outline, backgroundColor: color.surface,
  },
  selecionado: { backgroundColor: color.selected, borderColor: color.action },
  nome: { ...typography.body, fontWeight: '600', color: color.ink, flexShrink: 1 },
  pressionado: { opacity: 0.8 },
  desabilitado: { opacity: 0.5 },
});
