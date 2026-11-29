import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, Text, View } from 'react-native';

import { Icone, type NomeIcone } from '@/ui/icone';
import { color } from '@/ui/tema';

/** Rótulo da aba; a ativa ganha um ponto, além da cor. */
function aba(titulo: string, icone: NomeIcone) {
  return {
    title: titulo,
    tabBarIcon: ({ focused }: { focused: boolean }) => <Icone nome={icone} cor={focused ? color.action : color.muted} tamanho={22} />,
    tabBarLabel: ({ focused }: { focused: boolean }) => <View style={estilos.rotulo}>
      <Text maxFontSizeMultiplier={1.4} style={[estilos.texto, { color: focused ? color.action : color.muted }]}>{titulo}</Text>
      <View style={[estilos.ponto, focused && { backgroundColor: color.action }]} />
    </View>,
  };
}

export default function AbasLayout() {
  return <Tabs screenOptions={{
    headerShown: false, tabBarHideOnKeyboard: true,
    // Ícone mais baixo que o padrão (28): sobra lugar para o ponto sob o rótulo.
    tabBarIconStyle: { height: 22 },
    tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border },
    sceneStyle: { backgroundColor: color.background },
  }}>
    <Tabs.Screen name="index" options={aba('Início', 'inicio')} />
    <Tabs.Screen name="grupos" options={aba('Grupos', 'grupos')} />
    <Tabs.Screen name="acertos" options={aba('Acertos', 'acertos')} />
  </Tabs>;
}

const estilos = StyleSheet.create({
  rotulo: { alignItems: 'center' },
  texto: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  // Fora do fluxo, para não empurrar o rótulo.
  ponto: { position: 'absolute', bottom: -5, width: 4, height: 4, borderRadius: 2 },
});
