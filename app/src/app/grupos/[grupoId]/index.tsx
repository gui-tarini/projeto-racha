import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { CartaoRole } from '@/components/cartao-role';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { EditarNome } from '@/components/editar-nome';
import { LinhaPicotada } from '@/components/linha-picotada';
import { Botao, EstadoDados, Pagina, Texto, TituloLista } from '@/components/mobile';
import { resumoPessoas } from '@/components/pessoas';
import { Turma } from '@/components/turma';
import { space } from '@/constants/racha';
import { renomearGrupo, renomearParticipante } from '@/domain/grupos';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { formatarData, rolesAbertos, rolesEncerrados, type Role } from '@/features/roles';

/** Quantos rolês encerrados aparecem na turma; o resto fica no Histórico. */
const RECENTES = 3;

function CartaoSessao({ role }: { role: Role }) {
  const aberto = role.fimEm === null;
  return <CartaoRole destaque={aberto} rotulo={aberto ? 'Aberto agora' : undefined} titulo={role.nome}
    valorCentavos={role.totalCentavos} detalhe={`Desde ${formatarData(role.inicioEm)}`} acao="Abrir rolê"
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } })} />;
}

function DetalhesGrupo({ grupo }: { grupo: Grupo }) {
  const { atualizar } = useGrupos();
  const abertos = rolesAbertos([grupo]);
  const encerrados = rolesEncerrados([grupo]);

  return <Pagina acaoPrincipal={<>
    <Botao titulo="Começar rolê" secundario={abertos.length > 0 || grupo.participantes.length === 0}
      onPress={() => router.push({ pathname: '/novo-role', params: { grupoId: grupo.id } })} />
    {grupo.despesas.length > 0 ? <Botao titulo="Ver acertos da turma" secundario
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} /> : null}
  </>}>
    <CabecalhoComanda editorial rotulo="Turma" titulo={grupo.nome}>
      <Texto>{resumoPessoas(grupo.participantes)}</Texto>
    </CabecalhoComanda>
    {abertos.map((role) => <CartaoSessao key={role.sessaoId} role={role} />)}
    <Turma grupo={grupo} />
    {encerrados.length > 0 ? <View>
      <TituloLista>Últimos rolês</TituloLista>
      {encerrados.slice(0, RECENTES).map((role) => <CartaoSessao key={role.sessaoId} role={role} />)}
      {encerrados.length > RECENTES ? <View style={estilos.verMais}>
        <Botao titulo={`Ver os ${encerrados.length} no histórico`} secundario
          onPress={() => router.push({ pathname: '/historico', params: { grupoId: grupo.id } })} />
      </View> : null}
    </View> : null}
    <ComandaExpansivel discreta titulo="Editar nomes">
      <EditarNome nome={grupo.nome} rotulo="Nome da turma" salvar={(nome) => atualizar(grupo.id, (g) => renomearGrupo(g, nome))} />
      {grupo.participantes.map((p) => <View key={p.id} style={estilos.edicao}>
        <LinhaPicotada />
        <EditarNome nome={p.nome} rotulo={`Nome de ${p.nome}`}
          salvar={(nome) => atualizar(grupo.id, (g) => renomearParticipante(g, p.id, nome))} />
      </View>)}
    </ComandaExpansivel>
  </Pagina>;
}

export default function GrupoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <DetalhesGrupo key={grupo.id} grupo={grupo} /> : <Pagina><Texto>Turma não encontrada. Volte ao início.</Texto></Pagina>;
}

const estilos = StyleSheet.create({
  verMais: { paddingTop: space.md },
  edicao: { gap: space.sm },
});
