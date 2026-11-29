import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { ESCALA_MAXIMA, fonte } from '@/ui/tema';

type Props = { children: ReactNode; style?: StyleProp<TextStyle> };

/** Um por tela. */
export function Titulo({ children, style }: Props) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={ESCALA_MAXIMA.titulo} style={[fonte.titulo, style]}>{children}</Text>;
}

/** Nome do encontro em serifa itálica: identifica o rolê. */
export function Editorial({ children, style, linha = false }: Props & { linha?: boolean }) {
  return <Text accessibilityRole={linha ? undefined : 'header'} maxFontSizeMultiplier={ESCALA_MAXIMA.titulo}
    style={[linha ? fonte.editorialLinha : fonte.editorial, style]}>{children}</Text>;
}

export function Secao({ children, style }: Props) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={ESCALA_MAXIMA.titulo} style={[fonte.secao, style]}>{children}</Text>;
}

/** Escopo curto em caixa alta (ex.: "ROLÊ ABERTO"). */
export function Folio({ children, style }: Props) {
  return <Text maxFontSizeMultiplier={ESCALA_MAXIMA.titulo} style={[fonte.folio, style]}>{children}</Text>;
}

export function Corpo({ children, style }: Props) {
  return <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.corpo, style]}>{children}</Text>;
}

export function Apoio({ children, style }: Props) {
  return <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.apoio, style]}>{children}</Text>;
}

export function Meta({ children, style }: Props) {
  return <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.meta, style]}>{children}</Text>;
}
