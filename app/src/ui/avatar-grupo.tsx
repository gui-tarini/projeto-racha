import { StyleSheet, Text, View } from 'react-native';

import { iniciais } from '@/constants/comanda';
import { coresDoAvatarGrupo } from '@/constants/racha';
import type { Grupo } from '@/domain/modelos';
import { color, radius, typography } from '@/ui/tema';

/** Apoio visual. O nome completo acompanha o avatar e fornece a identificação acessível. */
export function AvatarGrupo({ grupo, compacto = false }: {
  grupo: Pick<Grupo, 'id' | 'nome'> | null;
  compacto?: boolean;
}) {
  const { fundo, texto } = grupo ? coresDoAvatarGrupo(grupo.id) : { fundo: color.surface, texto: color.muted };
  const inicial = grupo ? iniciais(grupo.nome, 1) || '?' : '+';
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[estilos.avatar, compacto && estilos.compacto, { backgroundColor: fundo }]}>
    <Text maxFontSizeMultiplier={1.2} style={[compacto ? typography.meta : typography.label, estilos.inicial, { color: texto }]}>
      {inicial}
    </Text>
  </View>;
}

const estilos = StyleSheet.create({
  avatar: {
    width: 44, height: 44, borderRadius: radius.field, borderWidth: 1, borderColor: color.outline,
    alignItems: 'center', justifyContent: 'center',
  },
  compacto: { width: 24, height: 24, borderRadius: radius.receipt },
  inicial: { fontWeight: '700' },
});
