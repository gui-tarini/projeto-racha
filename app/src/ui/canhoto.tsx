import * as Haptics from 'expo-haptics';
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DISTANCIA_RASGO, progressoDoRasgo, rasgou } from '@/features/rasgo';
import { color, comanda, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

const PASSO_FUROS = 18;

/** Furos na cor da página: o picote do canhoto de um ingresso. */
function Picote() {
  const [altura, setAltura] = useState(0);
  return <View style={estilos.picote} onLayout={(e) => setAltura(e.nativeEvent.layout.height)}>
    {Array.from({ length: Math.floor(altura / PASSO_FUROS) }, (_, i) => <View key={i} style={estilos.furo} />)}
  </View>;
}

/**
 * Cartão com canhoto destacável: puxar a aba para o lado "rasga" a comanda.
 * Passar da metade vibra; soltar depois dela confirma, antes dela volta sem
 * mudar nada. Com `arraste` desligado (movimento reduzido), o canhoto fica
 * parado e quem usa o componente oferece um botão.
 */
export function Canhoto({ children, arraste, desabilitado, onRasgar }: {
  children: ReactNode; arraste: boolean; desabilitado: boolean;
  /** Devolve `false` se não conseguiu gravar, para a aba voltar ao lugar. */
  onRasgar: () => Promise<boolean>;
}) {
  const deslocamento = useSharedValue(0);
  const passou = useRef(false);
  const [progresso, setProgresso] = useState(0);

  function voltar() {
    passou.current = false;
    setProgresso(0);
    deslocamento.set(withTiming(0, { duration: comanda.movimento.expansaoMs }));
  }

  async function rasgar() {
    setProgresso(1);
    if (!(await onRasgar())) voltar();
  }

  const gesto = usePanGesture({
    enabled: arraste && !desabilitado,
    runOnJS: true,
    // Só o eixo X: um movimento vertical cancela o gesto.
    activeOffsetX: [-8, 8],
    failOffsetY: [-24, 24],
    onUpdate: (evento) => {
      const x = Math.max(-DISTANCIA_RASGO, Math.min(DISTANCIA_RASGO, evento.translationX));
      deslocamento.set(x);
      setProgresso(progressoDoRasgo(x));
      const agora = rasgou(x);
      if (agora && !passou.current) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      passou.current = agora;
    },
    onDeactivate: (evento) => {
      if (!evento.canceled && rasgou(evento.translationX)) void rasgar();
      else voltar();
    },
  });

  const abaAnimada = useAnimatedStyle(() => ({ transform: [{ translateX: deslocamento.get() }] }));

  return <View style={{ gap: space.lg }}>
    <View style={estilos.cartao}>
      <View style={estilos.corpo}>{children}</View>
      <GestureDetector gesture={gesto}>
        <Animated.View style={[estilos.aba, abaAnimada]} accessible={arraste} accessibilityRole="button"
          accessibilityLabel="Canhoto: encerrar sessão" accessibilityState={{ disabled: desabilitado }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => { if (!desabilitado) void rasgar(); }}>
          <Picote />
          <View style={estilos.ponta}>
            <Text maxFontSizeMultiplier={1.2} style={estilos.palavra}>ENCERRAR</Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
    {arraste ? <View style={{ gap: space.sm }}>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progresso * 100) }} style={estilos.barra}>
        <View style={[estilos.preenchido, { width: `${progresso * 100}%` }]} />
      </View>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>
        Arraste a aba pro lado até sentir a vibração — é o corte confirmando.
      </Text>
    </View> : null}
  </View>;
}

const estilos = StyleSheet.create({
  cartao: { flexDirection: 'row', alignItems: 'stretch' },
  corpo: {
    flex: 1, minWidth: 0, padding: space.xl, gap: space.xs, backgroundColor: color.action,
    borderTopLeftRadius: radius.card, borderBottomLeftRadius: radius.card,
  },
  aba: {
    flexDirection: 'row', backgroundColor: color.action, overflow: 'hidden', userSelect: 'none',
    borderTopRightRadius: radius.card, borderBottomRightRadius: radius.card,
  },
  picote: { width: PASSO_FUROS, alignItems: 'center', justifyContent: 'space-evenly', overflow: 'hidden' },
  furo: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.background },
  ponta: { width: 54, minHeight: 128, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Mais larga que a ponta: a palavra gira sem quebrar de linha.
  palavra: {
    width: 120, textAlign: 'center', transform: [{ rotate: '-90deg' }],
    fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 2, color: color.lilac,
  },
  barra: { height: 8, borderRadius: 4, backgroundColor: color.border, overflow: 'hidden' },
  preenchido: { height: '100%', borderRadius: 4, backgroundColor: color.action },
});
