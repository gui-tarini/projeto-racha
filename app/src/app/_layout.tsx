import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useReducedMotion } from 'react-native-reanimated';

import { cores } from '@/components/mobile';
import { GruposProvider } from '@/features/grupos-contexto';

export default function RootLayout() {
  const semMovimento = useReducedMotion();
  return <GruposProvider>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerStyle: { backgroundColor: cores.fundo }, headerShadowVisible: false, headerTintColor: cores.texto, headerBackTitle: 'Voltar', contentStyle: { backgroundColor: cores.fundo }, animation: semMovimento ? 'none' : 'default' }}>
      <Stack.Screen name="index" options={{ title: 'Início', headerShown: false }} />
      <Stack.Screen name="novo-role" options={{ title: 'Novo rolê' }} />
      <Stack.Screen name="historico" options={{ title: 'Histórico' }} />
      <Stack.Screen name="turmas" options={{ title: 'Turmas' }} />
      <Stack.Screen name="grupos/[grupoId]/index" options={{ title: 'Turma' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/index" options={{ title: 'Rolê' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/despesa" options={{ title: 'Nova despesa' }} />
      <Stack.Screen name="grupos/[grupoId]/resumo" options={{ title: 'Acertos' }} />
    </Stack>
  </GruposProvider>;
}
