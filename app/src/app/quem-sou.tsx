import { router } from 'expo-router';

import { SeletorQuemSou } from '@/components/seletor-quem-sou';
import { useGrupos } from '@/features/grupos-contexto';
import { nomesDisponiveis } from '@/features/quem-sou';
import { Botao } from '@/ui/acao';
import { EstadoDados, Tela } from '@/ui/tela';

export default function QuemSouScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;

  return <Tela rodape={<Botao titulo="Pronto"
    onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
    <SeletorQuemSou nomes={nomesDisponiveis(grupos)} />
  </Tela>;
}
