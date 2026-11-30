import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ALVO, color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

type Variante = 'primario' | 'secundario' | 'perigo' | 'destaque';

const CORES: Record<Variante, { fundo: string; texto: string; pressionado: string; borda?: string }> = {
  primario: { fundo: color.action, texto: color.surface, pressionado: '#2219A8' },
  secundario: { fundo: color.surface, texto: color.action, pressionado: color.selected, borda: color.action },
  perigo: { fundo: color.negative, texto: color.surface, pressionado: '#6F1534' },
  destaque: { fundo: color.highlight, texto: color.ink, pressionado: '#D4E85C' },
};

/**
 * Botão com os quatro estados do manual: normal, pressionado, desabilitado e
 * carregando ("Salvando…" bloqueia novos toques). Sem animação de escala:
 * o retorno é só de cor, então vale igual com movimento reduzido.
 */
export function Botao({ titulo, onPress, variante = 'primario', desabilitado = false, carregando = false,
  tituloCarregando = 'Salvando…', dica, style, compacto = false, icone, selecionado, manterTeclado = false }: {
  titulo: string; onPress: () => void; variante?: Variante; desabilitado?: boolean; carregando?: boolean;
  tituloCarregando?: string; dica?: string; style?: StyleProp<ViewStyle>; compacto?: boolean; icone?: ReactNode; selecionado?: boolean;
  manterTeclado?: boolean;
}) {
  const semMovimento = useReducedMotion();
  const cores = CORES[variante];
  const bloqueado = desabilitado || carregando;
  return <Pressable accessibilityRole="button" accessibilityLabel={carregando ? tituloCarregando : titulo} accessibilityHint={dica}
    accessibilityState={{ disabled: bloqueado, busy: carregando, selected: selecionado }} disabled={bloqueado}
    onPress={() => { if (!manterTeclado) Keyboard.dismiss(); onPress(); }}
    style={({ pressed }) => [estilos.botao, compacto && estilos.compacto,
      { backgroundColor: pressed ? cores.pressionado : cores.fundo, borderColor: cores.borda ?? 'transparent' },
      bloqueado && !carregando && estilos.bloqueado, style]}>
    {carregando && !semMovimento ? <ActivityIndicator color={cores.texto} /> : null}
    {!carregando ? icone : null}
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto}
      style={[estilos.texto, { color: bloqueado && !carregando ? color.muted : cores.texto }]}>
      {carregando ? tituloCarregando : titulo}
    </Text>
  </Pressable>;
}

/** Ação de texto (sem caixa): "Ver tudo", "Desfazer". Mantém o alvo de 48. */
export function Link({ titulo, onPress, dica, desabilitado = false }: {
  titulo: string; onPress: () => void; dica?: string; desabilitado?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityHint={dica} accessibilityState={{ disabled: desabilitado }}
    disabled={desabilitado} hitSlop={8} onPress={onPress}
    style={({ pressed }) => [estilos.link, pressed && { opacity: 0.6 }]}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[estilos.linkTexto, desabilitado && { color: color.muted }]}>{titulo}</Text>
  </Pressable>;
}

/**
 * Erro ou confirmação junto da ação. O erro também é anunciado ao leitor de
 * tela, porque pode surgir fora da área focada.
 */
export function Aviso({ erro, mensagem }: { erro?: string | null; mensagem?: string | null }) {
  const texto = erro ?? mensagem;
  useEffect(() => {
    if (texto) AccessibilityInfo.announceForAccessibility(texto);
  }, [texto]);
  if (!texto) return null;
  return <View accessibilityLiveRegion="polite" style={[estilos.aviso, { backgroundColor: erro ? color.negativeBackground : color.positiveBackground }]}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, { color: erro ? color.negative : color.positive }]}>
      {erro ? `Ops: ${erro}` : mensagem}
    </Text>
  </View>;
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: 56, minWidth: ALVO, paddingHorizontal: space.xl, paddingVertical: space.md, borderRadius: radius.button,
    borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
  },
  compacto: { minHeight: ALVO, paddingHorizontal: space.lg, paddingVertical: space.sm },
  bloqueado: { backgroundColor: color.border, borderColor: 'transparent' },
  texto: { fontSize: 17, lineHeight: 22, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  link: { minHeight: ALVO, justifyContent: 'center', alignSelf: 'flex-start' },
  linkTexto: { ...typography.label, color: color.action, textDecorationLine: 'underline' },
  aviso: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.field },
});
