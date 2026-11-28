import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { textoAcompanhantes } from '@/components/selo-acompanhante';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { comanda } from '@/constants/comanda';
import { color, radius, space, typography } from '@/constants/racha';
import { MAXIMO_ACOMPANHANTES } from '@/domain/rateio-igualitario';
import { formatarCentavos } from '@/features/valores';

function Passo({ simbolo, leitura, desabilitado, onPress }: {
  simbolo: string; leitura: string; desabilitado: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={leitura} accessibilityState={{ disabled: desabilitado }}
    disabled={desabilitado} onPress={onPress}
    style={({ pressed }) => [estilos.passo, pressed && estilos.pressionado, desabilitado && estilos.desabilitado]}>
    <Text style={estilos.simbolo}>{simbolo}</Text>
  </Pressable>;
}

/**
 * Linha de comanda de uma pessoa. O toque no nome marca (presença ou consumo) e
 * os acompanhantes ficam presos à própria linha: nunca são outra pessoa.
 */
export function LinhaPessoaControle({ nome, marcado, estado, centavos, acompanhantes, desabilitado = false, onAlternar, onAcompanhantes }: {
  nome: string;
  /** Omita para uma linha sem marcação (só a lista da turma). */
  marcado?: boolean;
  /** Frase curta sob o nome (ex.: "Presente"). */
  estado?: string;
  /** Parte desta pessoa, já somando os acompanhantes. */
  centavos?: number;
  acompanhantes: number;
  desabilitado?: boolean;
  onAlternar?: () => void;
  /** Omita para esconder o controle de acompanhantes. */
  onAcompanhantes?: (quantidade: number) => void;
}) {
  const detalhe = [estado, acompanhantes > 0 ? textoAcompanhantes(acompanhantes) : null].filter(Boolean).join(' · ');
  const leitura = [nome, detalhe, centavos === undefined ? null : formatarCentavos(centavos)].filter(Boolean).join(', ');
  const conteudo = <>
    {marcado === undefined ? null : <View style={[estilos.marca, marcado && estilos.marcaCheia]}>
      {marcado ? <Text style={estilos.marcaTexto}>✓</Text> : null}
    </View>}
    <Avatar nome={nome} />
    <View style={estilos.identificacao}>
      <Text style={estilos.nome}>{nome}</Text>
      {detalhe ? <Text style={estilos.detalhe}>{detalhe}</Text> : null}
      {/* Embaixo do nome: sobra largura para os controles de acompanhante. */}
      {centavos === undefined ? null : <ValorDinheiro centavos={centavos} style={estilos.valor} />}
    </View>
  </>;

  return <View style={estilos.linha}>
    {onAlternar
      ? <Pressable accessibilityRole="checkbox" accessibilityLabel={leitura}
        accessibilityState={{ checked: marcado, disabled: desabilitado }} disabled={desabilitado} onPress={onAlternar}
        style={({ pressed }) => [estilos.pessoa, pressed && estilos.pressionado]}>{conteudo}</Pressable>
      : <View accessible accessibilityLabel={leitura} style={estilos.pessoa}>{conteudo}</View>}
    {onAcompanhantes ? <View style={estilos.passos}>
      {acompanhantes > 0 ? <>
        <Passo simbolo="−" leitura={`Tirar um acompanhante de ${nome}`} desabilitado={desabilitado}
          onPress={() => onAcompanhantes(acompanhantes - 1)} />
        <Text accessibilityElementsHidden importantForAccessibility="no" style={estilos.quantidade}>+{acompanhantes}</Text>
      </> : null}
      <Passo simbolo={acompanhantes > 0 ? '+' : '+1'} leitura={`Somar um acompanhante de ${nome}`}
        desabilitado={desabilitado || acompanhantes >= MAXIMO_ACOMPANHANTES} onPress={() => onAcompanhantes(acompanhantes + 1)} />
    </View> : null}
  </View>;
}

const estilos = StyleSheet.create({
  // Com texto ampliado, os controles descem para a linha de baixo.
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, borderBottomWidth: 1, borderColor: color.border },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.sm, flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  identificacao: { flex: 1 },
  nome: { ...typography.body, fontWeight: '600', color: color.ink },
  detalhe: { ...typography.meta, color: color.muted },
  valor: { alignSelf: 'flex-start' },
  marca: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: color.outline, alignItems: 'center', justifyContent: 'center' },
  marcaCheia: { backgroundColor: color.action, borderColor: color.action },
  marcaTexto: { color: color.surface, fontWeight: '700', fontSize: 14 },
  passos: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginLeft: 'auto' },
  passo: { minWidth: comanda.alvoMinimo, minHeight: comanda.alvoMinimo, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button },
  simbolo: { ...typography.section, color: color.action },
  quantidade: { ...typography.label, color: color.ink },
  pressionado: { backgroundColor: color.selected },
  desabilitado: { opacity: 0.4 },
});
