import { Stack } from 'expo-router';

import { color } from '@/constants/racha';
import { SessaoProvider } from '@/features/sessao-racha';

export default function RootLayout() {
  return (
    <SessaoProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.background } }} />
    </SessaoProvider>
  );
}
