import { StyleSheet, Text, View } from 'react-native';

import { corAvatar, iniciais } from '@/constants/comanda';
import { color, typography } from '@/constants/racha';

const DIAMETRO = 36;

/** Bolinha com as iniciais. É só apoio visual: o nome completo vai sempre ao lado. */
export function Avatar({ nome }: { nome: string }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[estilos.avatar, { backgroundColor: corAvatar(nome) }]}>
    <Text style={estilos.iniciais}>{iniciais(nome)}</Text>
  </View>;
}

const estilos = StyleSheet.create({
  avatar: {
    width: DIAMETRO, height: DIAMETRO, borderRadius: DIAMETRO / 2,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.ink,
  },
  iniciais: { ...typography.label, color: color.ink },
});
