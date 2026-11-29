import { color } from '@/ui/tema';

/** Aparência comum das pilhas de navegação (a raiz e a da aba Grupos). */
export function opcoesDePilha(semMovimento: boolean) {
  return {
    headerStyle: { backgroundColor: color.background }, headerShadowVisible: false, headerTintColor: color.action,
    headerTitleStyle: { color: color.ink }, headerBackTitle: 'Voltar', contentStyle: { backgroundColor: color.background },
    animation: semMovimento ? 'none' : 'default',
  } as const;
}
