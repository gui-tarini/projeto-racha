import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { GruposProvider } from '@/features/grupos-contexto';
import { QuemSouProvider } from '@/features/quem-sou-contexto';
import { opcoesDePilha } from '@/ui/pilha';

/** Garante as abas por baixo quando uma folha é aberta direto por um link. */
export const unstable_settings = { anchor: '(abas)' };

/**
 * Pilha raiz: as abas e, por cima delas, as tarefas curtas. Começar rolê e
 * lançar gasto abrem como folha; encerrar ocupa a tela toda, para o único
 * gesto disponível ser o lateral do canhoto.
 */
export default function RootLayout() {
  const semMovimento = useReducedMotion();
  const subir = semMovimento ? 'none' : 'slide_from_bottom';
  return <GestureHandlerRootView style={{ flex: 1 }}>
    <GruposProvider><QuemSouProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={opcoesDePilha(semMovimento)}>
        <Stack.Screen name="(abas)" options={{ title: 'Início', headerShown: false }} />
        <Stack.Screen name="novo-role" options={{ title: 'Começar rolê', presentation: 'modal', animation: subir }} />
        <Stack.Screen name="despesa" options={{ title: 'Nova despesa', presentation: 'modal', animation: subir }} />
        <Stack.Screen name="quem-sou" options={{ title: 'Quem é você?', presentation: 'modal', animation: subir }} />
        <Stack.Screen name="encerrar" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false, animation: subir }} />
      </Stack>
    </QuemSouProvider></GruposProvider>
  </GestureHandlerRootView>;
}
