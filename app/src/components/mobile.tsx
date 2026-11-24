import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGrupos } from '@/features/grupos-contexto';

export const cores = { fundo: '#f3f5f8', papel: '#ffffff', texto: '#18283b', secundario: '#516174', destaque: '#155e75', linha: '#c7d0db', erro: '#a51d2d', receber: '#11633d' };

export function Pagina({ children }: { children: ReactNode }) {
  const { salvando } = useGrupos();
  return <SafeAreaView style={estilos.pagina} edges={['bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={96}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={estilos.conteudo}>
        {salvando ? <View style={{ flexDirection: 'row', gap: 8 }}><ActivityIndicator /><Texto>Salvando no aparelho…</Texto></View> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Titulo({ children }: { children: ReactNode }) { return <Text style={estilos.titulo}>{children}</Text>; }
export function Texto({ children }: { children: ReactNode }) { return <Text style={estilos.texto}>{children}</Text>; }
export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <View style={estilos.secao}><Text style={estilos.subtitulo}>{titulo}</Text>{children}</View>;
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const { salvando } = useGrupos();
  return <View style={{ gap: 6 }}><Text style={estilos.rotulo}>{rotulo}</Text>
    <TextInput {...props} accessibilityLabel={rotulo} editable={!salvando && props.editable !== false}
      placeholderTextColor={cores.secundario} style={[estilos.campo, props.style]} />
  </View>;
}

export function Botao({ titulo, onPress, desabilitado = false, secundario = false }: {
  titulo: string; onPress: () => void; desabilitado?: boolean; secundario?: boolean;
}) {
  const { salvando } = useGrupos();
  const bloqueado = salvando || desabilitado;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: bloqueado }} disabled={bloqueado}
    onPress={onPress} style={({ pressed }) => [estilos.botao, secundario && estilos.botaoSecundario, (pressed || bloqueado) && { opacity: 0.5 }]}>
    <Text style={[estilos.botaoTexto, secundario && { color: cores.destaque }]}>{titulo}</Text>
  </Pressable>;
}

export function Escolha({ titulo, selecionada, onPress, unica = false }: { titulo: string; selecionada: boolean; onPress: () => void; unica?: boolean }) {
  const { salvando } = useGrupos();
  return <Pressable accessibilityRole={unica ? 'radio' : 'checkbox'} accessibilityState={{ checked: selecionada, disabled: salvando }}
    disabled={salvando} onPress={onPress} style={[estilos.escolha, selecionada && estilos.escolhaAtiva]}>
    <Text style={estilos.texto}>{selecionada ? '●' : '○'} {titulo}</Text>
  </Pressable>;
}

export function Feedback({ erro, mensagem }: { erro?: string | null; mensagem?: string | null }) {
  return <>{erro ? <Text accessibilityRole="alert" style={[estilos.aviso, { color: cores.erro }]}>{erro}</Text> : null}
    {mensagem ? <Text accessibilityLiveRegion="polite" style={[estilos.aviso, { color: cores.receber }]}>{mensagem}</Text> : null}</>;
}

export function EstadoDados() {
  const { carregando, erro, recarregar } = useGrupos();
  return <Pagina>{carregando ? <><ActivityIndicator accessibilityLabel="Carregando dados" /><Texto>Carregando seus grupos…</Texto></>
    : <><Titulo>Não foi possível carregar</Titulo><Feedback erro={erro} /><Texto>Seus registros não foram apagados. Tente abrir os dados novamente.</Texto><Botao titulo="Tentar novamente" onPress={recarregar} /></>}
  </Pagina>;
}

export const estilos = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20, gap: 18, paddingBottom: 36, width: '100%', maxWidth: 680, alignSelf: 'center' },
  titulo: { fontSize: 28, fontWeight: '700', color: cores.texto },
  subtitulo: { fontSize: 20, fontWeight: '600', color: cores.texto },
  texto: { fontSize: 16, lineHeight: 24, color: cores.texto },
  rotulo: { fontSize: 15, fontWeight: '600', color: cores.texto },
  secao: { padding: 16, backgroundColor: cores.papel, borderRadius: 12, borderWidth: 1, borderColor: cores.linha, gap: 12 },
  campo: { padding: 12, minHeight: 48, borderWidth: 1, borderColor: cores.linha, borderRadius: 8, fontSize: 17, color: cores.texto, backgroundColor: cores.papel },
  botao: { minHeight: 48, padding: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaque },
  botaoSecundario: { backgroundColor: cores.papel, borderWidth: 1, borderColor: cores.destaque },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  escolha: { padding: 12, minHeight: 48, borderWidth: 1, borderColor: cores.linha, borderRadius: 8 },
  escolhaAtiva: { backgroundColor: '#e4f1f4', borderColor: cores.destaque },
  aviso: { fontSize: 16, lineHeight: 23, paddingVertical: 6 },
});
