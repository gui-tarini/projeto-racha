import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SituacaoParaMim } from '@/features/quem-sou';
import { formatarCentavos, valorInteiro } from '@/features/valores';
import { Selo } from '@/ui/selo';
import { color, ESCALA_MAXIMA, space, typography } from '@/ui/tema';

const ROTULO = { pendente: 'a acertar', receber: 'a receber', pagar: 'a pagar' } as const;

/** A mesma situação falada pelo leitor de tela. */
export function leituraDaSituacao(situacao: SituacaoParaMim): string {
  if (situacao.tipo === 'acertado') return 'acertado';
  if (situacao.tipo === 'sem-despesas') return 'sem despesas';
  if (situacao.tipo === 'voce-zerado') return 'nada com você';
  return `${formatarCentavos(situacao.valorCentavos)} ${ROTULO[situacao.tipo]}`;
}

/**
 * Valor de um grupo no Início e em Grupos. Carimbo só no que é bom ("A receber",
 * "Acertado"); o que você paga fica em tinta neutra, sem caixa.
 */
export function ValorDoGrupo({ situacao, style }: { situacao: SituacaoParaMim; style?: StyleProp<ViewStyle> }) {
  if (situacao.tipo === 'sem-despesas') return null;
  if (situacao.tipo === 'acertado') return <View style={style}><Selo texto="Acertado" /></View>;
  if (situacao.tipo === 'voce-zerado') {
    return <View style={style}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, estilos.apoio]}>nada com você</Text>
    </View>;
  }
  return <View style={[estilos.coluna, style]}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.row, { color: color.ink }]}>{valorInteiro(situacao.valorCentavos)}</Text>
    {situacao.tipo === 'receber' ? <Selo texto={ROTULO.receber} />
      : <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, estilos.apoio]}>{ROTULO[situacao.tipo]}</Text>}
  </View>;
}

const estilos = StyleSheet.create({
  coluna: { gap: space.xs },
  apoio: { color: color.muted },
});
