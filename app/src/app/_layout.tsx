import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { cores } from '@/components/mobile';
import { GruposProvider } from '@/features/grupos-contexto';

export default function RootLayout() {
  return <GruposProvider>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerStyle: { backgroundColor: cores.fundo }, headerShadowVisible: false, headerTintColor: cores.texto, headerBackTitle: 'Voltar', contentStyle: { backgroundColor: cores.fundo } }}>
      <Stack.Screen name="index" options={{ title: 'Racha' }} />
      <Stack.Screen name="grupos/[grupoId]/index" options={{ title: 'Grupo' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/index" options={{ title: 'Sessão' }} />
      <Stack.Screen name="grupos/[grupoId]/sessoes/[sessaoId]/despesa" options={{ title: 'Nova despesa' }} />
      <Stack.Screen name="grupos/[grupoId]/resumo" options={{ title: 'Acertos' }} />
    </Stack>
  </GruposProvider>;
}
