import { router } from 'expo-router';
import { View } from 'react-native';

import { useGrupos } from '@/features/grupos-contexto';
import { resumoPessoas } from '@/features/pessoas';
import { formatarData, turmasRecentes } from '@/features/roles';
import { Botao } from '@/ui/acao';
import { Divisoria, LinhaLista } from '@/ui/entrada';
import { Bloco, EstadoDados, Tela } from '@/ui/tela';
import { Apoio, Corpo, Meta, Titulo } from '@/ui/texto';
import { space } from '@/ui/tema';

/**
 * Galeras (grupos): quem costuma sair junto. Nasce sozinha ao começar um rolê
 * com gente nova; aqui é só para consultar e ajustar.
 */
export default function GalerasScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const galeras = turmasRecentes(grupos);

  return <Tela rodape={<Botao titulo="Começar rolê com gente nova" variante="secundario"
    onPress={() => router.push({ pathname: '/novo-role', params: { grupoId: 'nova' } })} />}>
    <Bloco gap={space.sm}>
      <Titulo>Galeras</Titulo>
      <Apoio>O acerto final é por galera: soma todos os rolês da mesma turma de gente.</Apoio>
    </Bloco>
    {galeras.length === 0 ? <Apoio>Nenhuma galera ainda. Ela aparece quando você começa um rolê.</Apoio> : <View>
      {galeras.map((g, i) => {
        const ultimo = g.sessoes.reduce((maior, s) => (s.inicioEm > maior ? s.inicioEm : maior), '');
        const aberto = g.sessoes.some((s) => s.fimEm === null);
        const detalhe = [resumoPessoas(g.participantes), aberto ? 'rolê aberto' : ultimo ? `último rolê ${formatarData(ultimo)}` : 'sem rolê ainda'].join(' · ');
        return <View key={g.id}>
          {i > 0 ? <Divisoria /> : null}
          <LinhaLista rotulo={`${g.nome}, ${detalhe}`} onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: g.id } })}>
            <Corpo style={{ fontWeight: '700' }}>{g.nome}</Corpo>
            <Meta>{detalhe}</Meta>
          </LinhaLista>
        </View>;
      })}
    </View>}
  </Tela>;
}
