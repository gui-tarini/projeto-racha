import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { situacaoSaldo, type Acerto, type AcertoFlexivelExibicao, type LinhaSaldo } from '@/features/comanda';
import { textoAcompanhantes } from '@/features/pessoas';
import { formatarCentavos } from '@/features/valores';
import { Dinheiro } from '@/ui/dinheiro';
import { Avatar } from '@/ui/pessoa';
import { color, comanda, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

/** O papel da comanda: o único "cartão" da tela, com a sombra tinta da marca. */
export function Recibo({ children, tom = 'papel' }: { children: ReactNode; tom?: 'papel' | 'violeta' }) {
  return <View style={[estilos.recibo, tom === 'violeta' && estilos.violeta]}>{children}</View>;
}

/** Tracejado 4/4 que separa o total das partes. */
export function Picotado({ cor = color.outline }: { cor?: string }) {
  return <View importantForAccessibility="no" style={[estilos.picotado, { borderColor: cor }]} />;
}

/**
 * Rótulo à esquerda e valor à direita. Se o texto ampliado não couber, o valor
 * desce inteiro para a linha de baixo (alinhado à direita), sem cortar.
 */
export function LinhaValor({ rotulo, centavos, detalhe, cor }: { rotulo: string; centavos: number; detalhe?: string; cor?: string }) {
  return <View accessible accessibilityLabel={`${rotulo}${detalhe ? `, ${detalhe}` : ''}: ${formatarCentavos(centavos)}`} style={estilos.linhaValor}>
    <View style={estilos.linhaValorTexto}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, { color: color.ink, fontWeight: '600' }]}>{rotulo}</Text>
      {detalhe ? <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>{detalhe}</Text> : null}
    </View>
    <Dinheiro centavos={centavos} cor={cor} style={estilos.valorDireita} />
  </View>;
}

const SITUACAO = {
  recebe: { texto: 'recebe', cor: color.positive },
  paga: { texto: 'paga', cor: color.negative },
  zerado: { texto: 'tá zerado', cor: color.muted },
} as const;

/** Saldo nomeado: a situação vem escrita (não só pela cor). */
export function Saldo({ linha }: { linha: LinhaSaldo }) {
  const situacao = SITUACAO[situacaoSaldo(linha.saldoCentavos)];
  const valor = Math.abs(linha.saldoCentavos);
  const leitura = `${linha.nome}${linha.acompanhantes > 0 ? `, ${textoAcompanhantes(linha.acompanhantes)}` : ''}: ${situacao.texto}${valor > 0 ? ` ${formatarCentavos(valor)}` : ''}. Pagou ${formatarCentavos(linha.pagoCentavos)}, consumiu ${formatarCentavos(linha.consumoCentavos)}.`;
  return <View accessible accessibilityLabel={leitura} style={estilos.saldo}>
    <Avatar nome={linha.nome} acompanhantes={linha.acompanhantes} />
    <View style={estilos.linhaValorTexto}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, { fontWeight: '700', color: color.ink }]}>{linha.nome}</Text>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>
        pagou {formatarCentavos(linha.pagoCentavos)} · consumiu {formatarCentavos(linha.consumoCentavos)}
      </Text>
    </View>
    <View style={estilos.valorDireita}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, { color: situacao.cor, textAlign: 'right' }]}>{situacao.texto}</Text>
      {valor > 0 ? <Dinheiro centavos={valor} cor={situacao.cor} /> : null}
    </View>
  </View>;
}

/** "Ana → Bia R$ 25,00": o acerto em uma linha de leitura imediata. */
export function LinhaAcerto({ acerto }: { acerto: Acerto }) {
  return <View accessible accessibilityLabel={`${acerto.de} paga ${formatarCentavos(acerto.valorCentavos)} para ${acerto.para}`} style={estilos.acerto}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[estilos.acertoNomes, estilos.linhaValorTexto]}>
      {acerto.de} <Text style={{ color: color.action }}>→</Text> {acerto.para}
    </Text>
    <Dinheiro centavos={acerto.valorCentavos} style={estilos.valorDireita} />
  </View>;
}

/** Valor sugerido em destaque; débito exato e eventual excedente permanecem legíveis. */
export function LinhaAcertoFlexivel({ acerto }: { acerto: AcertoFlexivelExibicao }) {
  const detalhe = acerto.diferencaPendenteCentavos > 0
    ? `Faltariam ${formatarCentavos(acerto.diferencaPendenteCentavos)} se pagar a sugestão`
    : acerto.excedenteSugeridoCentavos > 0
      ? `Sugestão ${formatarCentavos(acerto.excedenteSugeridoCentavos)} acima da dívida; opcional`
      : 'Sem diferença';
  return <View accessible accessibilityLabel={`${acerto.de} para ${acerto.para}. Sugestão ${formatarCentavos(acerto.valorRecomendadoCentavos)}. Dívida exata ${formatarCentavos(acerto.valorExatoCentavos)}. ${detalhe}.`}
    style={estilos.acertoFlexivel}>
    <View style={estilos.linhaValorTexto}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={estilos.acertoNomes}>
        {acerto.de} <Text style={{ color: color.action }}>→</Text> {acerto.para}
      </Text>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>
        Dívida exata: {formatarCentavos(acerto.valorExatoCentavos)}
      </Text>
      {acerto.diferencaPendenteCentavos > 0 || acerto.excedenteSugeridoCentavos > 0
        ? <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>{detalhe}</Text>
        : null}
    </View>
    <View style={estilos.valorDireita}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>Sugestão</Text>
      <Dinheiro centavos={acerto.valorRecomendadoCentavos} style={typography.section} />
    </View>
  </View>;
}

const estilos = StyleSheet.create({
  recibo: {
    backgroundColor: color.surface, borderRadius: radius.receipt, borderWidth: 1.5, borderColor: color.ink,
    padding: space.xl, gap: space.md, boxShadow: comanda.sombra.boxShadow,
  },
  violeta: { backgroundColor: color.action, borderColor: color.ink },
  picotado: { borderTopWidth: 1.5, borderStyle: 'dashed' },
  linhaValor: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, minHeight: 48 },
  linhaValorTexto: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  valorDireita: { marginLeft: 'auto', alignItems: 'flex-end' },
  saldo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, paddingVertical: space.sm },
  acerto: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, minHeight: 56 },
  acertoFlexivel: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, minHeight: 72, paddingVertical: space.sm },
  acertoNomes: { ...typography.body, fontSize: 18, fontWeight: '700', color: color.ink, flexShrink: 1 },
});
