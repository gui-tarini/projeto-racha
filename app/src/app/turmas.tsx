import { router } from 'expo-router';
import { View } from 'react-native';

import { CartaoRole } from '@/components/cartao-role';
import { Botao, EstadoDados, Pagina, Texto } from '@/components/mobile';
import { resumoPessoas } from '@/components/pessoas';
import { useGrupos } from '@/features/grupos-contexto';
import { turmasRecentes } from '@/features/roles';

/** As turmas e suas pessoas. Cada linha leva à turma, onde se adiciona e renomeia. */
export default function TurmasScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;

  return <Pagina acaoPrincipal={<Botao titulo="Nova turma" secundario
    onPress={() => router.push({ pathname: '/novo-role', params: { nova: '1' } })} />}>
    {grupos.length === 0 ? <Texto>Nenhuma turma ainda.</Texto> : <View>
      {turmasRecentes(grupos).map((grupo) => {
        const nomes = grupo.participantes.slice(0, 3).map((p) => p.nome).join(', ');
        const resto = grupo.participantes.length > 3 ? '…' : '';
        const aberta = grupo.sessoes.some((s) => s.fimEm === null);
        return <CartaoRole key={grupo.id} titulo={grupo.nome} rotulo={aberta ? 'Rolê aberto' : undefined}
          detalhe={[resumoPessoas(grupo.participantes), nomes && `${nomes}${resto}`].filter(Boolean).join(' · ')}
          acao="Abrir turma" onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } })} />;
      })}
    </View>}
  </Pagina>;
}
