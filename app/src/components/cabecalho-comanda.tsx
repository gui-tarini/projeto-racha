import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaComanda } from '@/constants/fontes';
import { color, space, typography } from '@/constants/racha';

/**
 * Abertura de uma tela: escopo curto, nome e contexto.
 * `editorial` usa a serifa itálica, reservada ao nome do encontro.
 */
export function CabecalhoComanda({ rotulo, titulo, editorial = false, children }: {
  rotulo: string;
  titulo: string;
  editorial?: boolean;
  children?: ReactNode;
}) {
  return <View style={estilos.cabecalho}>
    <Text style={estilos.rotulo}>{rotulo}</Text>
    <Text accessibilityRole="header" style={editorial ? estilos.nome : estilos.titulo}>{titulo}</Text>
    {children}
  </View>;
}

const estilos = StyleSheet.create({
  cabecalho: { gap: space.xs },
  rotulo: { ...tipografiaComanda.rotuloMono, color: color.action, textTransform: 'uppercase' },
  titulo: { ...typography.title, color: color.ink },
  nome: { ...tipografiaComanda.nomeEditorial, color: color.ink },
});
