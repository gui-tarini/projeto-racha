import { StyleSheet, Text } from 'react-native';

import { color, radius, space, typography } from '@/constants/racha';

export function textoAcompanhantes(quantidade: number): string {
  return `com ${quantidade} ${quantidade === 1 ? 'acompanhante' : 'acompanhantes'}`;
}

/**
 * Sinal discreto "+1 acomp." ao lado do titular. É informativo: cada acompanhante
 * continua com a própria parte. Quem usa o componente leva o texto para a label.
 */
export function SeloAcompanhante({ quantidade }: { quantidade: number }) {
  return quantidade > 0 ? <Text style={estilos.selo}>+{quantidade} acomp.</Text> : null;
}

const estilos = StyleSheet.create({
  selo: {
    ...typography.label, color: color.ink, alignSelf: 'flex-start', overflow: 'hidden',
    paddingHorizontal: space.xs, borderRadius: radius.field / 2,
    borderWidth: 1, borderStyle: 'dashed', borderColor: color.outline, backgroundColor: color.surface,
  },
});
