import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { LinhaPicotada } from '@/components/linha-picotada';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { comanda } from '@/constants/comanda';
import { tipografiaComanda } from '@/constants/fontes';
import { color, radius, space, typography } from '@/constants/racha';

const { expansaoMs, pressaoMs } = comanda.movimento;
const facilitador = Easing.out(Easing.cubic);

// `ReduceMotion.System` aplica o estado final na hora quando o aparelho pede movimento reduzido.
const reacomodar = LinearTransition.duration(expansaoMs).easing(facilitador).reduceMotion(ReduceMotion.System);
const surgir = FadeIn.duration(expansaoMs).easing(facilitador).reduceMotion(ReduceMotion.System);
const sumir = FadeOut.duration(pressaoMs).reduceMotion(ReduceMotion.System);

/**
 * Recibo que a pessoa toca para abrir e ver o detalhe. O cabeçalho não tem
 * label própria: assim o leitor de tela lê o nome, o total e o resumo.
 * `discreta` é a versão sem caixa, para o que é secundário (histórico, ajustes).
 */
export function ComandaExpansivel({ titulo, valorCentavos, resumo, avatar, children, abertaInicial = false, discreta = false }: {
  titulo: string;
  avatar?: ReactNode;
  /** Total ao lado do nome; sem espaço, desce inteiro para a linha de baixo. */
  valorCentavos?: number;
  /** Conteúdo sempre visível, mesmo fechada. */
  resumo?: ReactNode;
  /** Detalhe revelado ao abrir. */
  children: ReactNode;
  abertaInicial?: boolean;
  discreta?: boolean;
}) {
  const [aberta, setAberta] = useState(abertaInicial);
  return <Animated.View layout={reacomodar} style={discreta ? estilos.discreta : [estilos.caixa, comanda.sombra]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberta }}
      accessibilityHint={aberta ? 'Fecha os detalhes' : 'Abre os detalhes'}
      onPress={() => setAberta((valor) => !valor)}
      style={({ pressed }) => [estilos.cabecalho, discreta && estilos.semMargem, pressed && estilos.pressionado]}>
      {avatar && <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{avatar}</View>}
      <View style={estilos.textos}>
        <View style={estilos.linhaTitulo}>
          <Text style={discreta ? estilos.tituloDiscreto : estilos.titulo}>{titulo}</Text>
          {valorCentavos === undefined ? null : <ValorDinheiro centavos={valorCentavos} tamanho="section" style={estilos.valor} />}
        </View>
        {resumo}
      </View>
      {/* Seta desenhada com bordas, para o leitor de tela não anunciar um símbolo. */}
      <View style={[estilos.seta, aberta && estilos.setaAberta]} />
    </Pressable>
    {aberta && <Animated.View entering={surgir} exiting={sumir} style={[estilos.conteudo, discreta && estilos.semMargem]}>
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
  discreta: { borderTopWidth: 1, borderColor: color.border },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: comanda.alvoMinimo, paddingHorizontal: space.lg, paddingVertical: space.md },
  semMargem: { paddingHorizontal: 0 },
  textos: { flex: 1 },
  linhaTitulo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.md },
  titulo: { ...tipografiaComanda.nomeLista, color: color.ink, flexGrow: 1, flexShrink: 1 },
  tituloDiscreto: { ...typography.body, fontWeight: '700', color: color.ink, flexGrow: 1, flexShrink: 1 },
  valor: { marginLeft: 'auto' },
  seta: {
    width: 10, height: 10, marginRight: space.xs, borderRightWidth: 2, borderBottomWidth: 2,
    borderColor: color.action, transform: [{ rotate: '45deg' }],
  },
  setaAberta: { transform: [{ rotate: '225deg' }] },
  pressionado: { backgroundColor: color.selected },
  conteudo: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
});
