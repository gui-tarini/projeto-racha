import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { corAvatar, iniciais } from '@/constants/comanda';
import { MAXIMO_ACOMPANHANTES } from '@/domain/rateio-igualitario';
import { textoAcompanhantes } from '@/features/pessoas';
import { ALVO, color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

/** Inicial sobre cor estável; o "+N" do acompanhante fica preso à pessoa. */
export function Avatar({ nome, acompanhantes = 0, apagado = false }: { nome: string; acompanhantes?: number; apagado?: boolean }) {
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={estilos.avatarArea}>
    <View style={[estilos.avatar, { backgroundColor: apagado ? color.border : corAvatar(nome) }]}>
      <Text maxFontSizeMultiplier={1.2} style={estilos.inicial}>{iniciais(nome, 1)}</Text>
    </View>
    {acompanhantes > 0 ? <View style={estilos.selo}>
      <Text maxFontSizeMultiplier={1.2} style={estilos.seloTexto}>+{acompanhantes}</Text>
    </View> : null}
  </View>;
}

/**
 * Ajuste de acompanhantes (−/+). Para o leitor de tela é um único controle
 * "ajustável": deslizar para cima ou para baixo muda o número.
 */
export function Contador({ nome, valor, onChange, desabilitado = false }: {
  nome: string; valor: number; onChange: (valor: number) => void; desabilitado?: boolean;
}) {
  const mudar = (delta: number) => {
    const proximo = Math.min(MAXIMO_ACOMPANHANTES, Math.max(0, valor + delta));
    if (proximo !== valor) onChange(proximo);
  };
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={`Acompanhantes de ${nome}`}
    accessibilityValue={{ text: textoAcompanhantes(valor) }} accessibilityState={{ disabled: desabilitado }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={(evento) => mudar(evento.nativeEvent.actionName === 'increment' ? 1 : -1)}
    style={estilos.contador}>
    <BotaoContador simbolo="−" ativo={!desabilitado && valor > 0} onPress={() => mudar(-1)} />
    <Text maxFontSizeMultiplier={1.4} style={[estilos.contadorValor, valor === 0 && { color: color.muted }]}>
      {valor === 0 ? '+0' : `+${valor}`}
    </Text>
    <BotaoContador simbolo="+" ativo={!desabilitado && valor < MAXIMO_ACOMPANHANTES} onPress={() => mudar(1)} />
  </View>;
}

function BotaoContador({ simbolo, ativo, onPress }: { simbolo: string; ativo: boolean; onPress: () => void }) {
  return <Pressable disabled={!ativo} onPress={onPress} importantForAccessibility="no"
    style={({ pressed }) => [estilos.contadorBotao, pressed && { backgroundColor: color.selected }]}>
    <Text maxFontSizeMultiplier={1.2} style={[estilos.contadorSimbolo, !ativo && { color: color.border }]}>{simbolo}</Text>
  </Pressable>;
}

type PropsLinhaSelecao = {
  nome: string; marcado: boolean; onAlternar: () => void;
  estado?: string; direita?: ReactNode; desabilitado?: boolean; papel?: 'checkbox' | 'radio';
};

/** Linha de presença ou consumo com avatar e acompanhantes. */
export function LinhaPessoa({ acompanhantes = 0, ...props }: PropsLinhaSelecao & { acompanhantes?: number }) {
  return <LinhaSelecao {...props}
    avatar={<Avatar nome={props.nome} acompanhantes={acompanhantes} apagado={!props.marcado} />}
    complemento={acompanhantes > 0 ? textoAcompanhantes(acompanhantes) : undefined}
    corEstado={props.marcado ? color.positive : color.muted} />;
}

/** Linha acessível de seleção, com check visível e espaço para um controle à direita. */
export function LinhaSelecao({
  nome, avatar, marcado, onAlternar, estado, direita, desabilitado = false,
  papel = 'checkbox', complemento, corEstado = color.muted,
}: PropsLinhaSelecao & {
  avatar: ReactNode; complemento?: string; corEstado?: string;
}) {
  const leitura = [nome, complemento, estado].filter(Boolean).join(', ');
  return <View style={estilos.linha}>
    <Pressable accessibilityRole={papel} accessibilityLabel={leitura} accessibilityState={{ checked: marcado, disabled: desabilitado }}
      disabled={desabilitado} onPress={onAlternar}
      style={({ pressed }) => [estilos.linhaToque, pressed && { opacity: 0.7 }]}>
      {avatar}
      <View style={estilos.linhaTextos}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[estilos.nome, !marcado && { color: color.muted }]}>{nome}</Text>
        {estado ? <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: corEstado }]}>{estado}</Text> : null}
      </View>
      <View style={[estilos.marca, papel === 'radio' && { borderRadius: 999 }, marcado && estilos.marcaLigada]}>
        {marcado ? <Text maxFontSizeMultiplier={1.2} style={estilos.marcaTexto}>✓</Text> : null}
      </View>
    </Pressable>
    {direita ? <View style={estilos.direita}>{direita}</View> : null}
  </View>;
}

/**
 * Pílula de escolha (quem pagou, o que foi) ou de adicionar ("+ Ana") quando
 * `adicionar` está ligado.
 */
export function ChipNome({ nome, onPress, selecionado = false, desabilitado = false, adicionar = false }: {
  nome: string; onPress: () => void; selecionado?: boolean; desabilitado?: boolean; adicionar?: boolean;
}) {
  return <Pressable accessibilityRole={adicionar ? 'button' : 'radio'} accessibilityLabel={adicionar ? `Adicionar ${nome}` : nome}
    accessibilityState={adicionar ? { disabled: desabilitado } : { checked: selecionado, disabled: desabilitado }} disabled={desabilitado} onPress={onPress}
    style={({ pressed }) => [estilos.chip, selecionado && estilos.chipSelecionado, pressed && { backgroundColor: color.selected }]}>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, { color: selecionado ? color.surface : color.ink }]}>
      {adicionar ? `+ ${nome}` : nome}
    </Text>
  </Pressable>;
}

const estilos = StyleSheet.create({
  avatarArea: { width: 44, height: 44 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: color.ink },
  inicial: { fontSize: 14, fontWeight: '800', color: color.ink },
  selo: {
    position: 'absolute', right: -8, bottom: -4, minWidth: 24, height: 20, paddingHorizontal: 4, borderRadius: 10,
    backgroundColor: color.action, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: color.background,
  },
  seloTexto: { fontSize: 11, fontWeight: '800', color: color.surface },
  contador: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.button, backgroundColor: color.surface, borderWidth: 1, borderColor: color.outline },
  contadorBotao: { width: ALVO, height: ALVO, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button },
  contadorSimbolo: { fontSize: 22, fontWeight: '700', color: color.action },
  contadorValor: { minWidth: 30, textAlign: 'center', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], color: color.ink },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, paddingVertical: space.xs },
  linhaToque: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.md },
  linhaTextos: { flex: 1, minWidth: 0 },
  nome: { ...typography.body, fontWeight: '700', color: color.ink },
  marca: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: color.outline, alignItems: 'center', justifyContent: 'center' },
  marcaLigada: { backgroundColor: color.action, borderColor: color.action },
  marcaTexto: { color: color.surface, fontSize: 15, fontWeight: '900' },
  direita: { marginLeft: 'auto' },
  chip: {
    minHeight: ALVO, paddingHorizontal: space.lg, borderRadius: 999, justifyContent: 'center',
    borderWidth: 1, borderColor: color.outline, backgroundColor: color.surface,
  },
  chipSelecionado: { backgroundColor: color.action, borderColor: color.action },
});
