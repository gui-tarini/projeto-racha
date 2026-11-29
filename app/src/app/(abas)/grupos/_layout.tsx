import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { opcoesDePilha } from '@/ui/pilha';

/** A lista de grupos fica sempre embaixo, mesmo entrando direto numa sessão. */
export const unstable_settings = { anchor: 'index' };

export default function GruposLayout() {
  const semMovimento = useReducedMotion();
  return <Stack screenOptions={opcoesDePilha(semMovimento)}>
    <Stack.Screen name="index" options={{ title: 'Grupos', headerShown: false }} />
    <Stack.Screen name="historico" options={{ title: 'Histórico' }} />
    <Stack.Screen name="[grupoId]/index" options={{ title: 'Grupo' }} />
    <Stack.Screen name="[grupoId]/resumo" options={{ title: 'Quem paga quem' }} />
    <Stack.Screen name="[grupoId]/sessoes/[sessaoId]/index" options={{ title: 'Sessão', headerShown: false }} />
  </Stack>;
}
