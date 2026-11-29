import { StyleSheet, View } from 'react-native';

import { ChipPessoa } from '@/components/chip-pessoa';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { chaveNome } from '@/features/quem-sou';
import { Aviso, Link } from '@/ui/acao';
import { Bloco } from '@/ui/tela';
import { Meta } from '@/ui/texto';
import { space } from '@/ui/tema';

export function SeletorQuemSou({ nomes }: { nomes: readonly string[] }) {
  const { nome, escolhas, carregando, erro, selecionar } = useQuemSou();
  const marcado = nome ? chaveNome(nome) : null;

  return <Bloco gap={space.sm}>
    {nomes.length === 0 ? <Meta>Adicione pessoas a um grupo para escolher seu nome.</Meta> : <>
      <Meta>Escolha seu nome uma vez. A seleção vale neste aparelho nos grupos em que você está cadastrado com esse nome.</Meta>
      <View accessibilityRole="radiogroup" accessibilityLabel="Escolha seu nome" style={estilos.chips}>
        {nomes.map((opcao) => <ChipPessoa key={opcao} nome={opcao} selecionado={chaveNome(opcao) === marcado}
          desabilitado={carregando} onPress={() => selecionar(opcao)} />)}
      </View>
    </>}
    {nome || Object.keys(escolhas).length > 0
      ? <Link titulo="Limpar seleção" desabilitado={carregando} onPress={() => selecionar(null)} /> : null}
    <Aviso erro={erro} />
  </Bloco>;
}

const estilos = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
