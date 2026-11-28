import type { ReactNode } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { SeloAcompanhante, textoAcompanhantes } from '@/components/selo-acompanhante';
import { ValorDinheiro } from '@/components/valor-dinheiro';
import { useGrupos } from '@/features/grupos-contexto';

import { comanda } from '@/constants/comanda';
import { color, layout, radius, space, typography } from '@/constants/racha';
import { formatarCentavos, tamanhoFonteValor } from '@/features/valores';

export const cores = {
  fundo: color.background, papel: color.surface, texto: color.ink, secundario: color.muted,
  destaque: color.action, linha: color.border, erro: color.negative, receber: color.positive,
};

export function Marca() {
  return <View style={estilos.areaMarca}><Image source={require('@/assets/images/racha-logo.png')} accessibilityLabel="Racha"
    accessible accessibilityIgnoresInvertColors resizeMode="contain" style={estilos.marca} /></View>;
}

/** Rótulo à esquerda e valor à direita; sem espaço, o valor inteiro desce de linha. */
export function LinhaValor({ titulo, centavos, leitura = titulo }: {
  titulo: string; centavos: number;
  /** Frase completa para o leitor de tela quando o rótulo visível é curto. */
  leitura?: string;
}) {
  return <View accessible accessibilityLabel={`${leitura}: ${formatarCentavos(centavos)}`} style={estilos.linhaValor}>
    <Text style={estilos.rotuloValor}>{titulo}</Text>
    <ValorDinheiro centavos={centavos} style={estilos.aDireita} />
  </View>;
}

export function Saldo({ participante, centavos, acompanhantes = 0 }: {
  participante: string; centavos: number; acompanhantes?: number;
}) {
  const positivo = centavos > 0;
  const negativo = centavos < 0;
  const cor = positivo ? cores.receber : negativo ? cores.erro : cores.secundario;
  const situacao = positivo ? 'A receber' : negativo ? 'A pagar' : 'Saldo zerado';
  const nome = acompanhantes > 0 ? `${participante}, ${textoAcompanhantes(acompanhantes)}` : participante;
  return <View accessible accessibilityLabel={`${nome}: ${situacao.toLowerCase()}, ${formatarCentavos(Math.abs(centavos))}`}
    style={estilos.saldo}>
    <Avatar nome={participante} />
    <View style={estilos.identificacaoSaldo}>
      <Text style={estilos.nomeSaldo}>{participante}</Text>
      <SeloAcompanhante quantidade={acompanhantes} />
      <Text style={[estilos.rotulo, { color: cor }]}>{situacao}</Text>
    </View>
    <ValorDinheiro centavos={Math.abs(centavos)} cor={cor} style={estilos.aDireita} />
  </View>;
}

export function Pagina({ children, acaoPrincipal, semCabecalho = false }: {
  children: ReactNode; acaoPrincipal?: ReactNode;
  /** Tela sem barra de navegação: a própria página respeita a área segura do topo. */
  semCabecalho?: boolean;
}) {
  const { salvando } = useGrupos();
  const alturaCabecalho = useHeaderHeight();
  const semMovimento = useReducedMotion();
  return <SafeAreaView style={estilos.pagina} edges={semCabecalho ? ['top', 'bottom', 'left', 'right'] : ['bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={semCabecalho ? 0 : alturaCabecalho}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={estilos.conteudo}>
        {salvando ? <View style={{ flexDirection: 'row', gap: space.sm }}>{semMovimento ? null : <ActivityIndicator color={cores.destaque} />}<Texto>Salvando no aparelho…</Texto></View> : null}
        {children}
      </ScrollView>
      {acaoPrincipal ? <View style={estilos.rodape}><View style={estilos.acoes}>{acaoPrincipal}</View></View> : null}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Titulo({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={estilos.titulo}>{children}</Text>; }
export function Texto({ children }: { children: ReactNode }) { return <Text style={estilos.texto}>{children}</Text>; }
/** Título de um bloco solto na página. */
export function TituloLista({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={estilos.tituloLista}>{children}</Text>; }

export function Campo({ rotulo, prefixo, manterEditavel = false, onFocus, onBlur, ...props }: TextInputProps & {
  rotulo: string;
  /** Texto fixo antes do valor (ex.: "R$"). Deixa o campo grande, só com a linha de baixo. */
  prefixo?: string;
  /** Não bloqueia enquanto grava: no iOS, bloquear fecharia o teclado entre um nome e outro. */
  manterEditavel?: boolean;
}) {
  const { salvando } = useGrupos();
  const [focado, setFocado] = useState(false);
  const entrada = <TextInput {...props} accessibilityLabel={rotulo} editable={(manterEditavel || !salvando) && props.editable !== false}
    onFocus={(evento) => { setFocado(true); onFocus?.(evento); }} onBlur={(evento) => { setFocado(false); onBlur?.(evento); }}
    placeholderTextColor={cores.secundario}
    maxFontSizeMultiplier={prefixo ? 1.3 : props.maxFontSizeMultiplier}
    style={[prefixo ? [estilos.entradaValor, { fontSize: tamanhoFonteValor(props.value ?? '') }] : [estilos.campo, focado && estilos.campoFocado], props.style]} />;
  return <View style={{ gap: space.sm }}><Text style={estilos.rotulo}>{rotulo}</Text>
    {prefixo ? <View style={[estilos.caixaValor, focado && estilos.campoFocado]}>
      <Text maxFontSizeMultiplier={1.3} style={estilos.prefixo}>{prefixo}</Text>{entrada}
    </View> : entrada}
  </View>;
}

export function Botao({ titulo, onPress, desabilitado = false, secundario = false, manterTeclado = false }: {
  titulo: string; onPress: () => void; desabilitado?: boolean; secundario?: boolean; manterTeclado?: boolean;
}) {
  const { salvando } = useGrupos();
  const bloqueado = salvando || desabilitado;
  return <Pressable accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ disabled: bloqueado }} disabled={bloqueado}
    onPress={() => { if (!manterTeclado) Keyboard.dismiss(); onPress(); }} style={({ pressed }) => [estilos.botao, secundario && estilos.botaoSecundario, pressed && estilos.pressionado, bloqueado && estilos.bloqueado]}>
    <Text style={[estilos.botaoTexto, secundario && { color: cores.destaque }]}>{titulo}</Text>
  </Pressable>;
}

export function Feedback({ erro, mensagem }: { erro?: string | null; mensagem?: string | null }) {
  return <>{erro ? <Text accessibilityRole="alert" style={[estilos.aviso, { color: cores.erro, backgroundColor: color.negativeBackground }]}>Erro: {erro}</Text> : null}
    {mensagem ? <Text accessibilityLiveRegion="polite" style={[estilos.aviso, { color: cores.receber, backgroundColor: color.positiveBackground }]}>{mensagem}</Text> : null}</>;
}

export function EstadoDados() {
  const { carregando, erro, recarregar } = useGrupos();
  const semMovimento = useReducedMotion();
  return <Pagina>{carregando ? <>{semMovimento ? null : <ActivityIndicator accessibilityLabel="Carregando dados" />}<Texto>Carregando suas turmas…</Texto></>
    : <><Titulo>Não foi possível carregar</Titulo><Feedback erro={erro} /><Texto>Seus registros não foram apagados. Tente abrir os dados novamente.</Texto><Botao titulo="Tentar novamente" onPress={recarregar} /></>}
  </Pagina>;
}

const estilos = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1, paddingHorizontal: space.margin, paddingTop: space.lg, paddingBottom: space.xl, gap: space.xl, width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center' },
  rodape: { borderTopWidth: 1, borderColor: color.border, backgroundColor: color.background },
  acoes: { width: '100%', maxWidth: layout.contentMaxWidth, paddingHorizontal: space.margin, paddingVertical: space.md, alignSelf: 'center', gap: space.sm },
  areaMarca: { padding: layout.logoClearSpace, alignSelf: 'flex-start', maxWidth: '100%' },
  marca: { width: layout.logoWidth, minWidth: layout.logoMinWidth, maxWidth: '100%', aspectRatio: layout.logoAspectRatio },
  titulo: { ...typography.title, color: cores.texto },
  texto: { ...typography.body, color: cores.secundario },
  tituloLista: { ...typography.section, color: cores.texto },
  rotulo: { ...typography.label, color: cores.texto },
  campo: { ...typography.body, padding: space.md, minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, borderWidth: 1, borderColor: color.outline, borderRadius: radius.field, color: cores.texto, backgroundColor: cores.papel },
  campoFocado: { borderColor: color.action },
  caixaValor: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 2, borderColor: color.outline },
  prefixo: { ...typography.section, color: cores.texto },
  // Sem `lineHeight` e com altura folgada: os dígitos não cortam em cima nem embaixo.
  entradaValor: { flex: 1, minWidth: 0, minHeight: 80, paddingVertical: space.sm, fontWeight: typography.hero.fontWeight, fontVariant: typography.hero.fontVariant, color: cores.texto },
  botao: { minHeight: comanda.alvoMinimo, minWidth: comanda.alvoMinimo, padding: space.md, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaque },
  botaoSecundario: { backgroundColor: cores.papel, borderWidth: 1, borderColor: cores.destaque },
  botaoTexto: { ...typography.body, color: cores.papel, fontWeight: '700', textAlign: 'center' },
  pressionado: { opacity: 0.8 },
  bloqueado: { opacity: 0.5 },
  aviso: { ...typography.body, padding: space.sm, borderRadius: radius.field },
  linhaValor: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm },
  rotuloValor: { ...typography.body, color: cores.texto, flexGrow: 1, flexShrink: 1 },
  aDireita: { marginLeft: 'auto', textAlign: 'right' },
  saldo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, minHeight: comanda.alvoMinimo },
  identificacaoSaldo: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  nomeSaldo: { ...typography.body, fontWeight: '700', color: cores.texto },
});
