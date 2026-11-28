import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPicotada } from '@/components/linha-picotada';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { comanda } from '@/constants/comanda';
import { tipografiaComanda } from '@/constants/fontes';
import { color, space, typography } from '@/constants/racha';

/**
 * Entrada de um rolê ou de uma turma. `destaque` (o que está aberto agora) usa o
 * papel violeta serrilhado; o resto vira uma linha simples, sem caixa.
 * Não tem label própria: o leitor de tela lê nome, valor e detalhe.
 */
export function CartaoRole({ rotulo, titulo, detalhe, acao, valorCentavos, destaque = false, onPress }: {
  /** Escopo curto (ex.: "Rolê aberto"). Omita quando a seção já diz o que é. */
  rotulo?: string;
  titulo: string;
  detalhe: string;
  /** Texto do que acontece ao tocar (ex.: "Abrir rolê"). */
  acao: string;
  /** Total do rolê, sempre inteiro: sem espaço, desce de linha. */
  valorCentavos?: number;
  destaque?: boolean;
  onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityHint={acao} onPress={onPress}
    style={({ pressed }) => pressed && estilos.pressionado}>
    {destaque ? <SuperficieComanda serrilhado corPapel={color.action}>
      {rotulo ? <Text style={estilos.rotulo}>{rotulo}</Text> : null}
      <Text style={[estilos.titulo, estilos.claro]}>{titulo}</Text>
      {valorCentavos === undefined ? null : <ValorDinheiro centavos={valorCentavos} tamanho="hero" cor={color.surface} />}
      <Text style={[estilos.detalhe, estilos.claro]}>{detalhe}</Text>
      <LinhaPicotada cor={color.lilac} />
      <Text style={[estilos.acao, estilos.claro]}>{acao}</Text>
    </SuperficieComanda> : <View style={estilos.linha}>
      <View style={estilos.conteudo}>
        <View style={estilos.identificacao}>
          <Text style={estilos.tituloLinha}>{titulo}</Text>
          <Text style={estilos.detalheLinha}>{rotulo ? `${rotulo} · ${detalhe}` : detalhe}</Text>
        </View>
        {valorCentavos === undefined ? null : <ValorDinheiro centavos={valorCentavos} style={estilos.valor} />}
      </View>
      {/* Seta desenhada com bordas, para o leitor de tela não anunciar um símbolo. */}
      <View style={estilos.seta} />
    </View>}
  </Pressable>;
}

const estilos = StyleSheet.create({
  rotulo: { ...typography.label, color: color.highlight },
  titulo: { ...tipografiaComanda.nomeEditorial },
  detalhe: { ...typography.body },
  acao: { ...typography.body, fontWeight: '700' },
  claro: { color: color.surface },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: comanda.alvoMinimo,
    paddingVertical: space.md, borderBottomWidth: 1, borderColor: color.border,
  },
  // Com texto ampliado, o valor desce para a linha de baixo em vez de espremer o nome.
  conteudo: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  identificacao: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  tituloLinha: { ...tipografiaComanda.nomeLista, color: color.ink },
  detalheLinha: { ...typography.meta, color: color.muted },
  valor: { marginLeft: 'auto', textAlign: 'right' },
  seta: { width: 10, height: 10, marginRight: space.xs, borderTopWidth: 2, borderRightWidth: 2, borderColor: color.action, transform: [{ rotate: '45deg' }] },
  pressionado: { opacity: 0.8 },
});
