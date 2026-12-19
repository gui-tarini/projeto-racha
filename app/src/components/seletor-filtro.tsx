import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Link } from '@/ui/acao';
import { Icone } from '@/ui/icone';
import { LinhaSelecao } from '@/ui/pessoa';
import { Corpo, Meta, Secao } from '@/ui/texto';
import { ALVO, color, radius, space } from '@/ui/tema';

type Opcao = { id: string; nome: string; contexto?: string; avatar?: ReactNode };

export function SeletorFiltro({ titulo, todos, opcoes, valor, onChange }: {
  titulo: string; todos: string; opcoes: readonly Opcao[];
  valor: string | null; onChange: (valor: string | null) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const semMovimento = useReducedMotion();
  const atual = opcoes.find((opcao) => opcao.id === valor);
  const resumo = atual ? [atual.nome, atual.contexto].filter(Boolean).join(' · ') : todos;
  const fechar = () => setAberto(false);
  const escolher = (id: string | null) => {
    fechar();
    onChange(id);
  };

  return <View style={estilos.celula}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}, ${resumo}`}
      accessibilityHint="Abre a lista de opções" accessibilityState={{ expanded: aberto, selected: Boolean(atual) }}
      onPress={() => setAberto(true)}
      style={({ pressed }) => [estilos.seletor, atual && estilos.filtroAtivo, pressed && estilos.pressionado]}>
      <View style={estilos.textos}>
        <Meta>{titulo}</Meta>
        <Corpo style={estilos.escolha}>{resumo}</Corpo>
      </View>
      <Icone nome="expandir" cor={color.action} tamanho={18} />
    </Pressable>
    {aberto ? <Modal visible presentationStyle="pageSheet" animationType={semMovimento ? 'none' : 'slide'}
      allowSwipeDismissal onRequestClose={fechar}>
      <SafeAreaProvider style={estilos.modal}>
        <SafeAreaView style={estilos.modal} accessibilityViewIsModal onAccessibilityEscape={fechar}>
          <View style={estilos.cabecalho}>
            <Secao style={estilos.titulo}>{`Filtrar por ${titulo.toLowerCase()}`}</Secao>
            <Link titulo="Fechar" onPress={fechar} />
          </View>
          <ScrollView style={estilos.lista} contentContainerStyle={estilos.conteudo}>
            <View accessibilityRole="radiogroup" accessibilityLabel={titulo}>
              <LinhaSelecao papel="radio" nome={todos} avatar={null} marcado={valor === null} onAlternar={() => escolher(null)} />
              {opcoes.map((opcao) => <LinhaSelecao key={opcao.id} papel="radio" nome={opcao.nome}
                avatar={opcao.avatar} estado={opcao.contexto} marcado={valor === opcao.id} onAlternar={() => escolher(opcao.id)} />)}
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal> : null}
  </View>;
}

const estilos = StyleSheet.create({
  celula: { flexBasis: 126, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  seletor: {
    flexGrow: 1, minHeight: ALVO, flexDirection: 'row', alignItems: 'center', gap: space.sm,
    paddingHorizontal: space.md, paddingVertical: space.sm,
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.outline, borderRadius: radius.field,
  },
  textos: { flex: 1, minWidth: 0 },
  escolha: { fontWeight: '600' },
  filtroAtivo: { backgroundColor: color.selected, borderColor: color.action },
  pressionado: { opacity: 0.8 },
  modal: { flex: 1, backgroundColor: color.background },
  cabecalho: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm,
    paddingHorizontal: space.margin, paddingTop: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.border,
  },
  titulo: { flexShrink: 1 },
  lista: { flex: 1 },
  conteudo: { paddingHorizontal: space.margin, paddingVertical: space.md },
});
