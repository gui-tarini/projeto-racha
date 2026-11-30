import { Text, type StyleProp, type TextStyle } from 'react-native';

import { formatarCentavos, tamanhoValorDestaque, valorInteiro } from '@/features/valores';
import { color, ESCALA_MAXIMA, typography } from '@/ui/tema';

/**
 * Valor em linha. Nunca recebe `numberOfLines`: se faltar espaço, a linha que o
 * contém quebra (flexWrap) e o valor desce inteiro, sem reticências.
 */
export function Dinheiro({ centavos, cor = color.ink, forte = true, style }: {
  centavos: number; cor?: string; forte?: boolean; style?: StyleProp<TextStyle>;
}) {
  return <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} accessibilityLabel={formatarCentavos(centavos)}
    style={[typography.row, { color: cor, fontWeight: forte ? '700' : '400', flexShrink: 0, textAlign: 'right' }, style]}>
    {valorInteiro(centavos)}
  </Text>;
}

/**
 * Valor principal da tela. A fonte base vem do tamanho do texto; o ajuste do
 * iOS só termina o encaixe. Sem `lineHeight`, que cortava o topo dos dígitos.
 */
export function DinheiroDestaque({ centavos, cor = color.ink, style, comSinal = false }: {
  centavos: number; cor?: string; style?: StyleProp<TextStyle>; comSinal?: boolean;
}) {
  const sinal = comSinal && centavos !== 0 ? (centavos > 0 ? '+' : '−') : '';
  const valor = sinal ? Math.abs(centavos) : centavos;
  const texto = sinal ? `${sinal} ${valorInteiro(valor)}` : valorInteiro(valor);
  const rotulo = sinal ? `${sinal} ${formatarCentavos(valor)}` : formatarCentavos(valor);
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.3} maxFontSizeMultiplier={ESCALA_MAXIMA.destaque}
    accessibilityLabel={rotulo}
    style={[{ fontSize: tamanhoValorDestaque(texto), fontWeight: '800', fontVariant: ['tabular-nums'], color: cor, paddingVertical: 4 }, style]}>
    {texto}
  </Text>;
}
