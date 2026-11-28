import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { LinhaPicotada } from '@/components/linha-picotada';
import { comanda } from '@/constants/comanda';
import { tipografiaComanda } from '@/constants/fontes';
import { color, radius, space } from '@/constants/racha';

const { expansaoMs, pressaoMs } = comanda.movimento;
const facilitador = Easing.out(Easing.cubic);

// `ReduceMotion.System` aplica o estado final na hora quando o aparelho pede movimento reduzido.
const reacomodar = LinearTransition.duration(expansaoMs).easing(facilitador).reduceMotion(ReduceMotion.System);
const surgir = FadeIn.duration(expansaoMs).easing(facilitador).reduceMotion(ReduceMotion.System);
const sumir = FadeOut.duration(pressaoMs).reduceMotion(ReduceMotion.System);

/**
 * Recibo que a pessoa toca para abrir e ver o detalhe. O cabeçalho não tem
 * label própria: assim o leitor de tela lê o escopo, o nome e o resumo (total).
 */
export function ComandaExpansivel({ rotulo, titulo, resumo, children, abertaInicial = false }: {
  /** Escopo curto acima do nome (ex.: "Despesa", "Sessão aberta"). */
  rotulo?: string;
  titulo: string;
  /** Conteúdo sempre visível, mesmo fechada (ex.: total da sessão). */
  resumo?: ReactNode;
  /** Detalhe revelado ao abrir. */
  children: ReactNode;
  abertaInicial?: boolean;
}) {
  const [aberta, setAberta] = useState(abertaInicial);
  return <Animated.View layout={reacomodar} style={[estilos.caixa, comanda.sombra]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberta }}
      accessibilityHint={aberta ? 'Fecha os detalhes' : 'Abre os detalhes'}
      onPress={() => setAberta((valor) => !valor)}
      style={({ pressed }) => [estilos.cabecalho, pressed && estilos.pressionado]}>
      {rotulo ? <Text style={estilos.rotulo}>{rotulo}</Text> : null}
      <View style={estilos.linhaTitulo}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {/* Seta desenhada com bordas, para o leitor de tela não anunciar um símbolo. */}
        <View style={[estilos.seta, aberta && estilos.setaAberta]} />
      </View>
      {resumo}
    </Pressable>
    {aberta && <Animated.View entering={surgir} exiting={sumir} style={estilos.conteudo}>
      <LinhaPicotada />
      {children}
    </Animated.View>}
  </Animated.View>;
}

const estilos = StyleSheet.create({
  caixa: {
    backgroundColor: color.surface, borderRadius: radius.receipt,
    borderWidth: 1, borderColor: color.ink, overflow: 'hidden',
  },
  cabecalho: { minHeight: comanda.alvoMinimo, padding: space.lg, gap: space.xs },
  rotulo: { ...tipografiaComanda.rotuloMono, color: color.muted, textTransform: 'uppercase' },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  titulo: { ...tipografiaComanda.nomeEditorial, color: color.ink, flexShrink: 1 },
  seta: {
    width: 10, height: 10, marginRight: space.xs, borderRightWidth: 2, borderBottomWidth: 2,
    borderColor: color.action, transform: [{ rotate: '45deg' }],
  },
  setaAberta: { transform: [{ rotate: '225deg' }] },
  pressionado: { backgroundColor: color.selected },
  conteudo: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
});
