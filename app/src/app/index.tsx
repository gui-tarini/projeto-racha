import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AtalhoSecao } from '@/components/atalho-secao';
import { CartaoRole } from '@/components/cartao-role';
import { Botao, EstadoDados, Marca, Pagina, Texto, Titulo, TituloLista } from '@/components/mobile';
import { space } from '@/constants/racha';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { formatarData, rolesAbertos, rolesEncerrados, type Role } from '@/features/roles';

function abrirRole({ grupoId, sessaoId }: Role) {
  router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId, sessaoId } });
}

function detalheRole(role: Role) {
  const despesas = `${role.despesas} ${role.despesas === 1 ? 'despesa' : 'despesas'}`;
  return `${role.turma} · ${despesas} · desde ${formatarData(role.inicioEm)}`;
}

/** O rolê aberto mais recente, com o lançamento de despesa a um toque. */
function RoleEmDestaque({ grupo, role }: { grupo: Grupo; role: Role }) {
  const semPessoas = grupo.participantes.length === 0;
  return <View style={estilos.bloco}>
    <CartaoRole destaque rotulo="Aberto agora" titulo={role.nome} valorCentavos={role.totalCentavos}
      detalhe={detalheRole(role)} acao="Abrir rolê" onPress={() => abrirRole(role)} />
    <Botao titulo={semPessoas ? 'Adicionar pessoas' : 'Nova despesa'} onPress={() => router.push(semPessoas
      ? { pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } }
      : { pathname: '/grupos/[grupoId]/sessoes/[sessaoId]/despesa', params: { grupoId: grupo.id, sessaoId: role.sessaoId } })} />
  </View>;
}

/** Só o que está acontecendo agora; o passado fica no Histórico. */
export default function InicioScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;

  const [principal, ...outros] = rolesAbertos(grupos);
  const encerrados = rolesEncerrados(grupos).length;

  return <Pagina semCabecalho acaoPrincipal={<Botao titulo="Novo rolê" secundario={Boolean(principal)}
    onPress={() => router.push('/novo-role')} />}>
    <Marca />
    <Titulo>Qual é o rolê?</Titulo>
    {principal
      ? <RoleEmDestaque grupo={grupos.find((g) => g.id === principal.grupoId)!} role={principal} />
      : <Texto>{grupos.length === 0
        ? 'Sua primeira comanda está em branco. Comece um rolê: tudo fica salvo neste aparelho.'
        : 'Nenhum rolê aberto agora.'}</Texto>}
    {outros.length > 0 ? <View>
      <TituloLista>Também em aberto</TituloLista>
      {outros.map((role) => <CartaoRole key={`${role.grupoId}/${role.sessaoId}`} titulo={role.nome}
        valorCentavos={role.totalCentavos} detalhe={detalheRole(role)} acao="Abrir rolê" onPress={() => abrirRole(role)} />)}
    </View> : null}
    {grupos.length > 0 ? <View style={estilos.atalhos}>
      <AtalhoSecao titulo="Turmas e pessoas" detalhe={`${grupos.length} ${grupos.length === 1 ? 'turma' : 'turmas'}`}
        onPress={() => router.push('/turmas')} />
      <AtalhoSecao titulo="Histórico" detalhe={`${encerrados} ${encerrados === 1 ? 'rolê encerrado' : 'rolês encerrados'}`}
        onPress={() => router.push('/historico')} />
    </View> : null}
  </Pagina>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.sm },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
