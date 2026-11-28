import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { comanda } from '@/constants/comanda';
import { color, radius, space, typography } from '@/constants/racha';

/**
 * Chip rápido de uma pessoa: avatar com iniciais, nome completo e, conforme o
 * contexto, seleção ou presença. Presença e seleção são informações separadas:
 * estar presente não comprova consumo.
 *
 * `dependente` é só um sinal visual discreto (anel tracejado + "Acompanhante");
 * a atribuição do custo a um responsável ainda não existe no domínio.
 */
export function ChipPessoa({ nome, dependente = false, selecionavel = false, unica = false, selecionado = false, presente, acao, grade = false, desabilitado = false, onPress }: {
  nome: string;
  dependente?: boolean;
  /** Chip de seleção (checkbox), como em "Quem consumiu?". */
  selecionavel?: boolean;
  /** Só uma pessoa pode ser marcada (radio), como em "Quem pagou?". */
  unica?: boolean;
  selecionado?: boolean;
  /** Presença na sessão. Omita para não mostrar. */
  presente?: boolean;
  /** O que o toque faz (ex.: "Registrar saída"). Aparece abaixo do nome. */
  acao?: string;
  /** Chamada rápida em grade: presença abaixo do nome; `acao` vai só para o leitor de tela. */
  grade?: boolean;
  /** Bloqueia o toque, por exemplo enquanto grava. */
  desabilitado?: boolean;
  onPress?: () => void;
}) {
  const marcado = selecionavel && selecionado;
  const presenca = presente === undefined ? null : presente ? 'Presente' : 'Ausente';
  // Com checkbox à direita, a presença desce para baixo do nome.
  const detalhe = [dependente ? 'Acompanhante' : null, selecionavel ? presenca : null, grade && presenca ? `${presente ? '●' : '○'} ${presenca}` : null].filter(Boolean).join(' · ');
  const descricao = [nome, dependente ? 'acompanhante' : null, presenca?.toLowerCase(), acao?.toLowerCase()].filter(Boolean).join(', ');

  const conteudo = <View style={[estilos.chip, marcado && estilos.chipSelecionado, grade && estilos.chipGrade, grade && presente && estilos.seloPresente, desabilitado && estilos.desabilitado]}>
    <Avatar nome={nome} dependente={dependente} />
    <View style={estilos.identificacao}>
      <Text style={estilos.nome}>{nome}</Text>
      {detalhe ? <Text style={[estilos.detalhe, grade && presente && estilos.textoPresente]}>{detalhe}</Text> : null}
      {acao && !grade ? <Text style={estilos.acao}>{acao}</Text> : null}
    </View>
    {selecionavel
      ? <View style={[estilos.marca, unica && estilos.marcaUnica, marcado && estilos.marcaSelecionada]}>
        {marcado ? <Text style={estilos.marcaTexto}>✓</Text> : null}
      </View>
      : presenca && !grade
        ? <View style={[estilos.selo, presente && estilos.seloPresente]}>
          <Text style={[estilos.detalhe, presente && estilos.textoPresente]}>{presente ? '● ' : '○ '}{presenca}</Text>
        </View>
        : null}
  </View>;

  if (!onPress) {
    const selecao = selecionavel ? (marcado ? ', selecionado' : ', não selecionado') : '';
    return <View accessible accessibilityLabel={`${descricao}${selecao}`}>{conteudo}</View>;
  }
  // Quando há toque, marcado/desmarcado é anunciado por `accessibilityState`, não pela label.
  return <Pressable accessibilityRole={selecionavel ? (unica ? 'radio' : 'checkbox') : 'button'} accessibilityLabel={descricao}
    accessibilityState={{ checked: selecionavel ? marcado : undefined, disabled: desabilitado }}
    disabled={desabilitado} onPress={onPress} style={({ pressed }) => pressed && estilos.pressionado}>
    {conteudo}
  </Pressable>;
}

const estilos = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
    minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, padding: space.sm,
    borderRadius: radius.button, backgroundColor: color.surface, borderWidth: 1, borderColor: color.outline,
  },
  chipSelecionado: { backgroundColor: color.selected, borderColor: color.action },
  chipGrade: { minHeight: 56 },
  identificacao: { flexGrow: 1, flexShrink: 1 },
  nome: { ...typography.body, fontWeight: '600', color: color.ink },
  detalhe: { ...typography.label, fontWeight: '400', color: color.muted },
  marca: {
    width: 24, height: 24, borderRadius: radius.field / 2, borderWidth: 1, borderColor: color.outline,
    alignItems: 'center', justifyContent: 'center',
  },
  marcaUnica: { borderRadius: 12 },
  acao: { ...typography.label, color: color.action },
  marcaSelecionada: { backgroundColor: color.action, borderColor: color.action },
  marcaTexto: { color: color.surface, fontWeight: '700', fontSize: 14 },
  selo: {
    paddingHorizontal: space.sm, paddingVertical: space.xs / 2,
    borderRadius: radius.field, borderWidth: 1, borderColor: color.outline,
  },
  seloPresente: { backgroundColor: color.positiveBackground, borderColor: color.positive },
  textoPresente: { color: color.positive, fontWeight: '600' },
  pressionado: { opacity: 0.8 },
  desabilitado: { opacity: 0.5 },
});
