import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useReducedMotion } from 'react-native-reanimated';

import { GruposProvider } from '@/features/grupos-contexto';
import { color } from '@/ui/tema';

/**
 * Pilha única. Começar rolê e lançar gasto abrem como folha (modal): são
 * tarefas curtas, que voltam para onde a pessoa estava.
 */
export default function RootLayout() {
  const semMovimento = useReducedMotion();
  return <GruposProvider>
    <StatusBar style="dark" />
    <Stack screenOptions={{
      headerStyle: { backgroundColor: color.background }, headerShadowVisible: false, headerTintColor: color.action,
      headerTitleStyle: { color: color.ink }, headerBackTitle: 'Voltar', contentStyle: { backgroundColor: color.background },
      animation: semMovimento ? 'none' : 'default',
    }}>
      <Stack.Screen name="index" options={{ title: 'Início', headerShown: false }} />
      <Stack.Screen name="novo-role" options={{ title: 'Começar rolê', presentation: 'modal', animation: semMovimento ? 'none' : 'slide_from_bottom' }} />
      <Stack.Screen name="historico" options={{ title: 'Histórico' }} />
      <Stack.Screen name="turmas" options={{ title: 'Galeras' }} />
      <Stack.Screen name="grupos/[grupoId]/index" options={{ title: 'Galera' }} />
      <Stack.Screen name="grupos/[grupoId]/resumo" options={{ title: 'Quem paga quem' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/index" options={{ title: 'Comanda' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/despesa" options={{ title: 'Lançar gasto', presentation: 'modal', animation: semMovimento ? 'none' : 'slide_from_bottom' }} />
    </Stack>
  </GruposProvider>;
}
