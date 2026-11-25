import type { PropsWithChildren, ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, radius, space, touchTarget, typography } from '@/constants/racha';
import { nomeGrupo } from '@/features/sessao-racha';

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function moeda(centavos: number | bigint) {
  const total = BigInt(centavos);
  const resto = total % 100n;
  return reais.formatToParts(total / 100n)
    .map(parte => parte.type === 'fraction' ? String(resto).padStart(2, '0') : parte.value)
    .join('');
}

export function Tela({ titulo, detalhe, rodape, marca = false, children }: PropsWithChildren<{
  titulo: string;
  detalhe?: string;
  rodape: ReactNode;
  marca?: boolean;
}>) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          <View style={styles.header}>
            {marca && (
              <Image
                source={require('@/assets/images/racha-logo.png')}
                accessibilityLabel="Racha"
                accessible
                resizeMode="contain"
                style={styles.logo}
              />
            )}
            <Text style={styles.group}>{nomeGrupo}</Text>
            <Text accessibilityRole="header" style={styles.title}>{titulo}</Text>
            {detalhe && <Text style={styles.body}>{detalhe}</Text>}
          </View>
          {children}
        </View>
        <View style={styles.footer}>{rodape}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Botao({ texto, onPress, destaque = false }: {
  texto: string;
  onPress: () => void;
  destaque?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [
      destaque ? styles.textButton : styles.button, pressed && styles.pressed,
    ]}>
      <Text style={destaque ? styles.highlight : styles.buttonText}>{texto}</Text>
    </Pressable>
  );
}

export function Cartao({ children, onPress }: PropsWithChildren<{ onPress?: () => void }>) {
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [
        styles.card, pressed && styles.pressed,
      ]}>
        {children}
      </Pressable>
    );
  }
  return <View style={styles.card}>{children}</View>;
}

export function LinhaValor({ titulo, detalhe, centavos }: {
  titulo: string;
  detalhe: string;
  centavos: number;
}) {
  return (
    <>
      <View style={styles.amountRow}>
        <Text style={styles.rowTitle}>{titulo}</Text>
        <Text style={styles.rowAmount}>{moeda(centavos)}</Text>
      </View>
      <Text style={styles.body}>{detalhe}</Text>
    </>
  );
}

export function Resumo({ pessoa, centavos, children, positivo = false }: PropsWithChildren<{
  pessoa: string;
  centavos: bigint;
  positivo?: boolean;
}>) {
  const textColor = positivo ? color.positive : color.surface;
  return (
    <View style={[styles.summary, positivo && styles.positive]}>
      <Text style={[styles.body, { color: textColor }]}>{pessoa} tem a receber</Text>
      <Text style={[styles.amount, { color: textColor }]}>{moeda(centavos)}</Text>
      {children}
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.background },
  scroll: { flexGrow: 1, padding: space.lg },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: space.xl },
  footer: { width: '100%', maxWidth: 520, alignSelf: 'center', marginTop: 'auto', paddingTop: space.xl, gap: space.sm },
  header: { gap: space.xs },
  logo: { width: 136, height: 30, margin: space.sm, marginBottom: space.md },
  group: { ...typography.label, color: color.action },
  title: { ...typography.title, color: color.ink },
  body: { ...typography.body, color: color.muted },
  section: { gap: space.md },
  heading: { ...typography.body, fontWeight: '700', color: color.ink },
  button: {
    backgroundColor: color.action, borderRadius: radius.button, minHeight: touchTarget,
    alignItems: 'center', justifyContent: 'center', padding: space.md,
  },
  textButton: { minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  buttonText: { ...typography.body, fontWeight: '700', color: color.surface, textAlign: 'center' },
  highlight: { ...typography.body, fontWeight: '700', color: color.highlight },
  pressed: { opacity: 0.8 },
  card: {
    padding: space.lg, borderRadius: radius.card, backgroundColor: color.surface,
    borderWidth: 1, borderColor: color.border, gap: space.xs,
  },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space.sm },
  rowTitle: { ...typography.body, color: color.ink, fontWeight: '700', flexGrow: 1, flexShrink: 1 },
  rowAmount: { ...typography.body, color: color.ink, fontWeight: '700', fontVariant: ['tabular-nums'], marginLeft: 'auto', textAlign: 'right' },
  summary: { backgroundColor: color.action, borderRadius: radius.card, padding: space.lg, gap: space.xs },
  positive: { backgroundColor: color.positiveBackground },
  amount: { ...typography.amount },
  positiveText: { ...typography.body, color: color.positive },
});
