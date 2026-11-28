import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CartaoRole } from '@/components/cartao-role';
import { Botao, Campo, EstadoDados, Texto } from '@/components/mobile';
import { color, layout, space } from '@/constants/racha';
import { useGrupos } from '@/features/grupos-contexto';
import { buscarRoles, formatarData, rolesEncerrados, type Role } from '@/features/roles';

function LinhaHistorico({ role }: { role: Role }) {
  const pessoas = `${role.participantes.length} ${role.participantes.length === 1 ? 'pessoa' : 'pessoas'}`;
  return <CartaoRole titulo={role.nome} valorCentavos={role.totalCentavos}
    detalhe={`${formatarData(role.inicioEm)} · ${role.turma} · ${pessoas}`} acao="Abrir rolê"
    onPress={() => router.push({
      pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId },
    })} />;
}

/** Rolês encerrados, com busca. `grupoId` limita a uma turma. */
export default function HistoricoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId?: string }>();
  const { grupos, carregando, erro } = useGrupos();
  const [busca, setBusca] = useState('');
  if (carregando || erro) return <EstadoDados />;

  const turma = grupos.find((g) => g.id === grupoId);
  const todos = rolesEncerrados(turma ? [turma] : grupos);
  const achados = buscarRoles(todos, busca);

  return <SafeAreaView style={estilos.pagina} edges={['bottom', 'left', 'right']}>
    <Stack.Screen options={{ title: 'Histórico' }} />
    {/* A busca fica fixa; só a lista rola. */}
    {todos.length > 0 ? <View style={estilos.busca}>
      <Campo rotulo={turma ? `Buscar em ${turma.nome}` : 'Buscar por rolê, turma ou pessoa'} placeholder="Ex.: churrasco, Bia"
        value={busca} onChangeText={setBusca} autoCorrect={false} returnKeyType="search" />
      {busca ? <Botao titulo="Limpar busca" secundario manterTeclado onPress={() => setBusca('')} /> : null}
    </View> : null}
    <FlatList data={achados} keyExtractor={(role) => `${role.grupoId}/${role.sessaoId}`}
      renderItem={({ item }) => <LinhaHistorico role={item} />}
      contentContainerStyle={estilos.lista} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      ListEmptyComponent={<Texto>{todos.length === 0
        ? 'Nenhum rolê encerrado ainda. Quando um terminar, ele aparece aqui.'
        : 'Nada encontrado. Tente outro nome.'}</Texto>} />
  </SafeAreaView>;
}

const colunas = { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', paddingHorizontal: space.margin } as const;

const estilos = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: color.background },
  busca: { ...colunas, paddingTop: space.md, gap: space.sm },
  lista: { ...colunas, paddingTop: space.sm, paddingBottom: space.xl },
});
