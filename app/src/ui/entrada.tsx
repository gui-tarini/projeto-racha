import { useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { rotuloTecla, type Tecla } from '@/features/teclado-valor';
import { color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';
import { FocoFormulario } from '@/ui/use-teclado-formulario';

/**
 * Campo de texto com rótulo visível. Um único contorno, que fica violeta no
 * foco e vinho com erro (com a mensagem logo abaixo).
 */
export function Campo({ rotulo, erro, ...props }: TextInputProps & { rotulo: string; erro?: string | null }) {
  const [focado, setFocado] = useState(false);
  const foco = useContext(FocoFormulario);
  const bloco = useRef<ComponentRef<typeof View>>(null);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);
  const alvo = useMemo(() => ({ bloco, entrada }), []);
  useEffect(() => () => foco?.desfocar(alvo), [foco, alvo]);

  return <View ref={bloco} collapsable={false} onLayout={() => foco?.reposicionar(alvo)} style={{ gap: space.xs }}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={typography.label}>{rotulo}</Text>
    <TextInput placeholderTextColor={color.muted} maxFontSizeMultiplier={ESCALA_MAXIMA.texto} {...props} ref={entrada}
      accessibilityLabel={rotulo} accessibilityHint={erro ?? props.accessibilityHint}
      onFocus={(e) => { setFocado(true); foco?.focar(alvo); props.onFocus?.(e); }}
      onBlur={(e) => { setFocado(false); foco?.desfocar(alvo); props.onBlur?.(e); }}
      style={[estilos.campo, focado && { borderColor: color.action, borderWidth: 2 }, erro ? { borderColor: color.negative } : null, props.style]} />
    {erro ? <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.negative }]}>{erro}</Text> : null}
  </View>;
}

const TECLAS: readonly Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'apagar'];

/**
 * Teclado numérico próprio: sempre visível, sem vírgula para errar e sem cobrir
 * o resto da tela como o teclado do sistema. Segurar "apagar" zera o valor.
 */
export function TecladoValor({ onTecla, desabilitado = false }: { onTecla: (tecla: Tecla) => void; desabilitado?: boolean }) {
  return <View style={estilos.teclado}>
    {TECLAS.map((tecla) => <Pressable key={tecla} accessibilityRole="keyboardkey" accessibilityLabel={rotuloTecla(tecla)}
      accessibilityHint={tecla === 'apagar' ? 'Toque e segure para zerar' : undefined}
      disabled={desabilitado} accessibilityState={{ disabled: desabilitado }}
      onPress={() => onTecla(tecla)} onLongPress={tecla === 'apagar' ? () => onTecla('limpar') : undefined}
      style={({ pressed }) => [estilos.tecla, pressed && { backgroundColor: color.selected }]}>
      <Text maxFontSizeMultiplier={1.3} style={estilos.teclaTexto}>{tecla === 'apagar' ? '⌫' : tecla}</Text>
    </Pressable>)}
  </View>;
}

/** Linha de lista tocável: conteúdo livre à esquerda e seta discreta. */
export function LinhaLista({ children, onPress, rotulo, dica }: {
  children: ReactNode; onPress: () => void; rotulo: string; dica?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={rotulo} accessibilityHint={dica} onPress={onPress}
    style={({ pressed }) => [estilos.linha, pressed && { backgroundColor: color.selected }]}>
    <View style={estilos.linhaConteudo}>{children}</View>
    <Text importantForAccessibility="no" style={estilos.seta}>›</Text>
  </Pressable>;
}

/** Divisória fina entre itens; o resto da tela vive de espaço, não de caixas. */
export function Divisoria() {
  return <View style={estilos.divisoria} />;
}

const estilos = StyleSheet.create({
  campo: {
    ...typography.body, minHeight: 52, paddingHorizontal: space.lg, paddingVertical: space.md,
    borderWidth: 1, borderColor: color.outline, borderRadius: radius.field, backgroundColor: color.surface, color: color.ink,
  },
  teclado: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xs },
  tecla: { width: '33.333%', minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button },
  teclaTexto: { fontSize: 26, fontWeight: '600', fontVariant: ['tabular-nums'], color: color.ink },
  linha: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, marginHorizontal: -space.sm, paddingHorizontal: space.sm, borderRadius: radius.field },
  linhaConteudo: { flex: 1, minWidth: 0 },
  seta: { fontSize: 28, color: color.muted, lineHeight: 30 },
  divisoria: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
});
