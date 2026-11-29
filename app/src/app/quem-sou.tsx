import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ChipPessoa } from '@/components/chip-pessoa';
import { useGrupos } from '@/features/grupos-contexto';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { euNoGrupo } from '@/features/quem-sou';
import { turmasRecentes } from '@/features/roles';
import { Aviso, Botao } from '@/ui/acao';
import { Bloco, EstadoDados, Tela } from '@/ui/tela';
import { Apoio, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

/** Uma escolha por grupo. Tocar de novo no nome marcado desmarca. */
export default function QuemSouScreen() {
  const { grupos, carregando, erro } = useGrupos();
  const quemSou = useQuemSou();
  if (carregando || erro) return <EstadoDados />;
  const comGente = turmasRecentes(grupos).filter((g) => g.participantes.length > 0);

  return <Tela rodape={<Botao titulo="Pronto"
    onPress={() => (router.canGoBack() ? router.back() : router.replace('/acertos'))} />}>
    <Apoio>Toque no seu nome em cada grupo. Fica só neste aparelho e não é login. Toque de novo para desmarcar.</Apoio>
    <Aviso erro={quemSou.erro} />
    {comGente.length === 0 ? <Apoio>Nenhum grupo com pessoas ainda.</Apoio> : comGente.map((grupo) => {
      const eu = euNoGrupo(grupo, quemSou.escolhas);
      return <Bloco key={grupo.id}>
        <Secao>{grupo.nome}</Secao>
        <View accessibilityRole="radiogroup" accessibilityLabel={`Quem é você em ${grupo.nome}`} style={estilos.chips}>
          {grupo.participantes.map((p) => <ChipPessoa key={p.id} nome={p.nome} selecionado={eu?.id === p.id}
            desabilitado={quemSou.carregando}
            onPress={() => quemSou.marcar(grupo.id, eu?.id === p.id ? null : p.id)} />)}
        </View>
      </Bloco>;
    })}
  </Tela>;
}

const estilos = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
