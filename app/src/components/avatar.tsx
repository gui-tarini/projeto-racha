import { StyleSheet, Text, View } from 'react-native';

import { corAvatar, iniciais } from '@/constants/comanda';
import { color, typography } from '@/constants/racha';

const DIAMETRO = 36;

/**
 * Bolinha com as iniciais ou, para acompanhante, "+1" com anel tracejado.
 * É só apoio visual: o nome completo vai sempre ao lado.
 */
export function Avatar({ nome, dependente = false }: { nome: string; dependente?: boolean }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[estilos.avatar, dependente && estilos.dependente, { backgroundColor: corAvatar(nome) }]}>
    <Text style={estilos.iniciais}>{dependente ? '+1' : iniciais(nome)}</Text>
  </View>;
}

const estilos = StyleSheet.create({
  avatar: {
    width: DIAMETRO, height: DIAMETRO, borderRadius: DIAMETRO / 2,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.ink,
  },
  dependente: { borderStyle: 'dashed', borderWidth: 2 },
  iniciais: { ...typography.label, color: color.ink },
});
