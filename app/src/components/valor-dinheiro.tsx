import type { StyleProp, TextStyle } from 'react-native';
import { Text } from 'react-native';

import { color, typography } from '@/constants/racha';
import { formatarCentavos } from '@/features/valores';

/**
 * Sem `lineHeight`: no iOS, junto de `adjustsFontSizeToFit`, ele cortava o topo
 * e a base dos dígitos. A altura natural da fonte nunca corta.
 *
 * Valor monetário que não quebra linha nem ganha reticências: o espaço depois de
 * "R$" não separa e, se o número não couber, a fonte diminui até caber.
 * Em linhas com `flexWrap`, o valor desce inteiro antes de precisar encolher.
 */
export function ValorDinheiro({ centavos, tamanho = 'row', cor = color.ink, style }: {
  centavos: number;
  tamanho?: 'hero' | 'section' | 'row';
  cor?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { lineHeight: _semAlturaFixa, ...fonte } = typography[tamanho];
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4}
    style={[fonte, { paddingVertical: 2, color: cor, fontVariant: ['tabular-nums'], flexShrink: 0, maxWidth: '100%' }, style]}>
    {formatarCentavos(centavos).replace(' ', ' ')}
  </Text>;
}
