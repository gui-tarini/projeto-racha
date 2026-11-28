import { Pressable, StyleSheet, Text } from 'react-native';

import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPicotada } from '@/components/linha-picotada';
import { tipografiaComanda } from '@/constants/fontes';
import { color, space, typography } from '@/constants/racha';

/**
 * Comanda que a pessoa toca para entrar em um rolê ou em uma sessão.
 * `destaque` usa o papel violeta serrilhado: reserve para o que está aberto agora.
 * Não tem label própria: o leitor de tela lê escopo, nome, detalhe e ação.
 */
export function CartaoRole({ rotulo, titulo, detalhe, acao, destaque = false, onPress }: {
  /** Escopo curto acima do nome (ex.: "Sessão aberta"). */
  rotulo: string;
  titulo: string;
  detalhe: string;
  /** Texto do que acontece ao tocar (ex.: "Abrir sessão"). */
  acao: string;
  destaque?: boolean;
  onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && estilos.pressionado}>
    <SuperficieComanda serrilhado={destaque} corPapel={destaque ? color.action : color.surface}>
      <Text style={[estilos.rotulo, destaque && estilos.rotuloDestaque]}>{rotulo}</Text>
      <Text style={[estilos.titulo, destaque && estilos.claro]}>{titulo}</Text>
      <Text style={[estilos.detalhe, destaque && estilos.claro]}>{detalhe}</Text>
      <LinhaPicotada cor={destaque ? color.lilac : color.outline} />
      <Text style={[estilos.acao, destaque && estilos.claro]}>{acao}</Text>
    </SuperficieComanda>
  </Pressable>;
}

const estilos = StyleSheet.create({
  rotulo: { ...tipografiaComanda.rotuloMono, color: color.muted, textTransform: 'uppercase' },
  rotuloDestaque: { color: color.highlight },
  titulo: { ...tipografiaComanda.nomeEditorial, color: color.ink },
  detalhe: { ...typography.body, color: color.muted },
  acao: { ...typography.body, fontWeight: '700', color: color.action, paddingVertical: space.xs },
  claro: { color: color.surface },
  pressionado: { opacity: 0.8 },
});
