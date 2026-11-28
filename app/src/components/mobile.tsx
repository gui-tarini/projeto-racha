import type { ReactNode } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGrupos } from '@/features/grupos-contexto';

import { comanda } from '@/constants/comanda';
import { color, layout, radius, space, typography } from '@/constants/racha';
import { formatarCentavos } from '@/features/valores';

export const cores = {
  fundo: color.background, papel: color.surface, texto: color.ink, secundario: color.muted,
  destaque: color.action, linha: color.border, erro: color.negative, receber: color.positive,
};

export function Marca() {
  return <View style={estilos.areaMarca}><Image source={require('@/assets/images/racha-logo.png')} accessibilityLabel="Racha"
    accessible accessibilityIgnoresInvertColors resizeMode="contain" style={estilos.marca} /></View>;
}

export function LinhaValor({ titulo, centavos, destaque = false }: { titulo: string; centavos: number; destaque?: boolean }) {
  return <View accessible accessibilityLabel={`${titulo}: ${formatarCentavos(centavos)}`}
    style={[estilos.linhaValor, destaque && estilos.linhaDestaque]}>
    <Text style={estilos.rotuloValor}>{titulo}</Text>
    <Text style={[estilos.valor, destaque && estilos.valorDestaque]}>{formatarCentavos(centavos)}</Text>
  </View>;
}

export function Saldo({ participante, centavos, compacto = false }: { participante: string; centavos: number; compacto?: boolean }) {
  const positivo = centavos > 0;
  const negativo = centavos < 0;
  const cor = positivo ? cores.receber : negativo ? cores.erro : cores.secundario;
  const fundo = positivo ? color.positiveBackground : negativo ? color.negativeBackground : color.background;
  const situacao = positivo ? 'A receber' : negativo ? 'A pagar' : 'Saldo zerado';
  return <View accessible accessibilityLabel={`${participante}: ${situacao.toLowerCase()}, ${formatarCentavos(Math.abs(centavos))}`}
    style={[estilos.saldo, compacto && estilos.saldoCompacto, { backgroundColor: fundo }]}>
    <View style={estilos.identificacaoSaldo}>
      <Text style={estilos.rotulo}>{participante}</Text>
      <Text style={[estilos.rotulo, { color: cor }]}>{situacao}</Text>
    </View>
    <Text style={[compacto ? estilos.valor : estilos.valorDestaque, { color: cor }]}>{formatarCentavos(Math.abs(centavos))}</Text>
  </View>;
}

export function Pagina({ children, acaoPrincipal }: { children: ReactNode; acaoPrincipal?: ReactNode }) {
  const { salvando } = useGrupos();
  const alturaCabecalho = useHeaderHeight();
  return <SafeAreaView style={estilos.pagina} edges={['bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={alturaCabecalho}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={estilos.conteudo}>
        {salvando ? <View style={{ flexDirection: 'row', gap: space.sm }}><ActivityIndicator color={cores.destaque} /><Texto>Salvando no aparelho…</Texto></View> : null}
        {children}
      </ScrollView>
      {acaoPrincipal ? <View style={estilos.rodape}><View style={estilos.acoes}>{acaoPrincipal}</View></View> : null}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Titulo({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={estilos.titulo}>{children}</Text>; }
export function Texto({ children }: { children: ReactNode }) { return <Text style={estilos.texto}>{children}</Text>; }
/** Título de um bloco solto na página, sem a caixa de `Secao`. */
export function TituloLista({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={estilos.tituloLista}>{children}</Text>; }
export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <View style={estilos.secao}><Text accessibilityRole="header" style={estilos.subtitulo}>{titulo}</Text>{children}</View>;
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const { salvando } = useGrupos();
  return <View style={{ gap: space.sm }}><Text style={estilos.rotulo}>{rotulo}</Text>
    <TextInput {...props} accessibilityLabel={rotulo} editable={!salvando && props.editable !== false}
      placeholderTextColor={cores.secundario} style={[estilos.campo, props.style]} />
  </View>;
}

export function Botao({ titulo, onPress, desabilitado = false, secundario = false }: {
  titulo: string; onPress: () => void; desabilitado?: boolean; secundario?: boolean;
}) {
  const { salvando } = useGrupos();
  const bloqueado = salvando || desabilitado;
  return <Pressable accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ disabled: bloqueado }} disabled={bloqueado}
    onPress={() => { Keyboard.dismiss(); onPress(); }} style={({ pressed }) => [estilos.botao, secundario && estilos.botaoSecundario, pressed && estilos.pressionado, bloqueado && estilos.bloqueado]}>
    <Text style={[estilos.botaoTexto, secundario && { color: cores.destaque }]}>{titulo}</Text>
  </Pressable>;
}

export function Escolha({ titulo, selecionada, onPress, unica = false }: { titulo: string; selecionada: boolean; onPress: () => void; unica?: boolean }) {
  const { salvando } = useGrupos();
  return <Pressable accessibilityRole={unica ? 'radio' : 'checkbox'} accessibilityLabel={titulo} accessibilityState={{ checked: selecionada, disabled: salvando }}
    disabled={salvando} onPress={onPress} style={[estilos.escolha, selecionada && estilos.escolhaAtiva]}>
    <Text style={[estilos.texto, selecionada && estilos.textoSelecionado]}>{selecionada ? '✓ ' : '○ '}{titulo}</Text>
  </Pressable>;
}

export function Feedback({ erro, mensagem }: { erro?: string | null; mensagem?: string | null }) {
  return <>{erro ? <Text accessibilityRole="alert" style={[estilos.aviso, { color: cores.erro, backgroundColor: color.negativeBackground }]}>Erro: {erro}</Text> : null}
    {mensagem ? <Text accessibilityLiveRegion="polite" style={[estilos.aviso, { color: cores.receber, backgroundColor: color.positiveBackground }]}>{mensagem}</Text> : null}</>;
}

export function EstadoDados() {
  const { carregando, erro, recarregar } = useGrupos();
  return <Pagina>{carregando ? <><ActivityIndicator accessibilityLabel="Carregando dados" /><Texto>Carregando seus grupos…</Texto></>
    : <><Titulo>Não foi possível carregar</Titulo><Feedback erro={erro} /><Texto>Seus registros não foram apagados. Tente abrir os dados novamente.</Texto><Botao titulo="Tentar novamente" onPress={recarregar} /></>}
  </Pagina>;
}

const estilos = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1, padding: space.lg, gap: space.xl, width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center' },
  rodape: { borderTopWidth: 1, borderColor: color.border, backgroundColor: color.surface },
  acoes: { width: '100%', maxWidth: layout.contentMaxWidth, padding: space.lg, alignSelf: 'center', gap: space.sm },
  areaMarca: { padding: layout.logoClearSpace, alignSelf: 'flex-start', maxWidth: '100%' },
  marca: { width: layout.logoWidth, minWidth: layout.logoMinWidth, maxWidth: '100%', aspectRatio: layout.logoAspectRatio },
  titulo: { ...typography.title, color: cores.texto },
  subtitulo: { ...typography.body, fontWeight: '700', color: cores.texto },
  texto: { ...typography.body, color: cores.secundario },
  tituloLista: { fontSize: 22, lineHeight: 27, fontWeight: '700', color: cores.texto },
  rotulo: { ...typography.label, color: cores.texto },
  secao: { padding: space.lg, backgroundColor: cores.papel, borderRadius: radius.card, borderWidth: 1, borderColor: cores.linha, gap: space.md },
  campo: { ...typography.body, padding: space.md, minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, borderWidth: 1, borderColor: color.muted, borderRadius: radius.field, color: cores.texto, backgroundColor: cores.papel },
  botao: { minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, padding: space.md, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaque },
  botaoSecundario: { backgroundColor: cores.papel, borderWidth: 1, borderColor: cores.destaque },
  botaoTexto: { ...typography.body, color: cores.papel, fontWeight: '700', textAlign: 'center' },
  pressionado: { opacity: 0.8 },
  bloqueado: { opacity: 0.5 },
  escolha: { padding: space.md, minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, justifyContent: 'center', borderWidth: 1, borderColor: color.muted, borderRadius: radius.field },
  escolhaAtiva: { backgroundColor: color.selected, borderColor: cores.destaque },
  textoSelecionado: { color: cores.destaque, fontWeight: '600' },
  aviso: { ...typography.body, padding: space.sm, borderRadius: radius.field },
  linhaValor: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space.sm },
  linhaDestaque: { flexDirection: 'column', alignItems: 'flex-start' },
  rotuloValor: { ...typography.body, color: cores.texto, flexGrow: 1, flexShrink: 1 },
  valor: { ...typography.body, color: cores.texto, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 1, maxWidth: '100%', marginLeft: 'auto', textAlign: 'right' },
  valorDestaque: { ...typography.amount, flexShrink: 1 },
  saldo: { padding: space.md, borderRadius: radius.field, gap: space.xs },
  saldoCompacto: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  identificacaoSaldo: { flexShrink: 1, gap: space.xs },
});
