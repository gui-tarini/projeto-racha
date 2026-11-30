import type { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGrupos } from '@/features/grupos-contexto';
import { Aviso, Botao } from '@/ui/acao';
import { Icone } from '@/ui/icone';
import { Apoio, Editorial, Folio, Titulo } from '@/ui/texto';
import { ALVO, color, layout, space } from '@/ui/tema';
import { FocoFormulario, useTecladoFormulario } from '@/ui/use-teclado-formulario';

/**
 * Rodapé fixo em repouso. Durante a digitação, a rolagem inclui as ações do
 * rodapé para que elas caibam mesmo com teclado e texto ampliado.
 */
export function Tela({ children, rodape, semCabecalho = false }: {
  children: ReactNode; rodape?: ReactNode;
  /** Tela sem barra nativa: a própria tela respeita o topo seguro. */
  semCabecalho?: boolean;
}) {
  const { area, rolagem, ajuste, foco, agendar, atualizarAltura, atualizarPosicao } = useTecladoFormulario();
  const acoes = rodape ? <View key="rodape" style={estilos.rodape}><View style={estilos.coluna}>{rodape}</View></View> : null;
  return <FocoFormulario.Provider value={foco}>
    <SafeAreaView style={estilos.tela} edges={semCabecalho ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}>
      <View ref={area} collapsable={false} style={[estilos.flex, { paddingBottom: ajuste.espaco }]} onLayout={agendar}>
        <ScrollView ref={rolagem} style={estilos.flex} keyboardShouldPersistTaps="handled" keyboardDismissMode="none"
          automaticallyAdjustKeyboardInsets={false} contentInsetAdjustmentBehavior="never"
          onLayout={({ nativeEvent }) => atualizarAltura(nativeEvent.layout.height)}
          onContentSizeChange={agendar}
          onScroll={({ nativeEvent }) => atualizarPosicao(nativeEvent.contentOffset.y)} scrollEventThrottle={16}
          contentContainerStyle={estilos.crescer}>
          <View key="conteudo" style={estilos.conteudo}>{children}</View>
          {ajuste.aberto ? acoes : null}
        </ScrollView>
        {ajuste.aberto ? null : acoes}
      </View>
    </SafeAreaView>
  </FocoFormulario.Provider>;
}

/** Bloco de conteúdo com espaçamento interno curto (título + lista). */
export function Bloco({ children, gap = space.md }: { children: ReactNode; gap?: number }) {
  return <View style={{ gap }}>{children}</View>;
}

export function Marca() {
  return <View style={estilos.areaMarca}>
    <Image source={require('@/assets/images/racha-logo.png')} accessibilityLabel="Racha" accessible
      accessibilityIgnoresInvertColors resizeMode="contain" style={estilos.marca} />
  </View>;
}

/** Cabeçalho das telas sem barra nativa: voltar, escopo e nome em itálico. */
export function CabecalhoVoltar({ sobre, titulo }: { sobre: string; titulo: string }) {
  return <View style={estilos.cabecalho}>
    <Pressable accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={estilos.voltar}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <Icone nome="voltar" cor={color.ink} />
    </Pressable>
    <View style={estilos.flex}>
      <Folio>{sobre.toUpperCase()}</Folio>
      <Editorial linha>{titulo}</Editorial>
    </View>
  </View>;
}

/** Carregando ou falha ao abrir o banco local. */
export function EstadoDados() {
  const { carregando, erro, recarregar } = useGrupos();
  const semMovimento = useReducedMotion();
  if (carregando) {
    return <Tela>
      {semMovimento ? null : <ActivityIndicator color={color.action} accessibilityLabel="Carregando" />}
      <Apoio>Abrindo suas comandas…</Apoio>
    </Tela>;
  }
  return <Tela rodape={<Botao titulo="Tentar de novo" onPress={recarregar} />}>
    <Titulo>Não deu pra abrir</Titulo>
    <Aviso erro={erro} />
    <Apoio>Nada foi apagado. Tente abrir os dados de novo.</Apoio>
  </Tela>;
}

/** Rota com id que não existe mais (ex.: link antigo). */
export function NaoEncontrado({ oque }: { oque: string }) {
  return <Tela><Titulo>Sumiu da mesa</Titulo><Apoio>{oque} não foi encontrado neste aparelho.</Apoio></Tela>;
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  crescer: { flexGrow: 1 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  voltar: { width: ALVO, height: ALVO, marginLeft: -space.md, alignItems: 'center', justifyContent: 'center' },
  tela: { flex: 1, backgroundColor: color.background },
  conteudo: {
    flexGrow: 1, width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center',
    paddingHorizontal: space.margin, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xxl,
  },
  rodape: { backgroundColor: color.background, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.border },
  coluna: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', paddingHorizontal: space.margin, paddingTop: space.md, paddingBottom: space.sm, gap: space.sm },
  areaMarca: { padding: layout.logoClearSpace, marginLeft: -layout.logoClearSpace, alignSelf: 'flex-start' },
  // Altura explícita: sem ela vale a altura original do PNG (270) e sobra um vão.
  marca: { width: layout.logoWidth, minWidth: layout.logoMinWidth, height: layout.logoWidth / layout.logoAspectRatio },
});
