import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FiltroOpcoes } from '@/components/filtro-opcoes';
import { useGrupos } from '@/features/grupos-contexto';
import { agruparPorMes, buscarRoles, dataDeReferencia, formatarData, rolesConsolidados, type Role } from '@/features/roles';
import { rotularGrupos } from '@/features/rotulos-grupos';
import { formatarCentavos } from '@/features/valores';
import { Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { Dinheiro } from '@/ui/dinheiro';
import { Campo, Divisoria, LinhaLista } from '@/ui/entrada';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Segmentado } from '@/ui/segmentado';
import { Bloco, EstadoDados, Tela } from '@/ui/tela';
import { Editorial, Folio, Meta, Titulo } from '@/ui/texto';
import { space } from '@/ui/tema';

const VISOES = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'abertos', rotulo: 'Abertos' },
  { valor: 'encerrados', rotulo: 'Encerrados' },
] as const;
type Visao = typeof VISOES[number]['valor'];

const ESTADO_VAZIO: Record<Visao, { titulo: string; descricao: string }> = {
  todos: { titulo: 'Nenhum rolê por aqui', descricao: 'Comece um rolê para registrar despesas da galera.' },
  abertos: { titulo: 'Nenhum rolê aberto', descricao: 'Os rolês em andamento aparecem aqui.' },
  encerrados: { titulo: 'Nenhum rolê encerrado', descricao: 'As comandas fechadas aparecem aqui.' },
};

function LinhaRole({ role, grupoRotulo }: { role: Role; grupoRotulo: string }) {
  const quem = role.participantes.length > 0 ? role.participantes.join(', ') : 'sem presença marcada';
  const encerrado = role.fimEm !== null;
  const situacao = encerrado ? 'Encerrado' : 'Aberto';
  const referencia = dataDeReferencia(role);
  const data = Number.isNaN(Date.parse(referencia)) ? 'Data não registrada' : formatarData(referencia);
  const valor = role.despesas > 0 ? formatarCentavos(role.totalCentavos) : 'Sem despesas';
  return <LinhaLista rotulo={`${role.nome}, ${grupoRotulo}, ${situacao}, ${data}, ${valor}. ${quem}`}
    dica={encerrado ? 'Abre a comanda fechada' : 'Abre a comanda em andamento'}
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } })}>
    <View style={estilos.linha}>
      <View style={estilos.identidade}>
        <AvatarGrupo grupo={{ id: role.grupoId, nome: role.turma }} />
        <View style={estilos.textos}>
          <Editorial linha>{role.nome}</Editorial>
          <Meta>{grupoRotulo}</Meta>
          <Meta>{`${situacao} · ${data}`}</Meta>
          <Meta>{role.despesas > 0 ? quem : `${quem} · Sem despesas`}</Meta>
        </View>
      </View>
      {role.despesas > 0 ? <Dinheiro centavos={role.totalCentavos} style={estilos.valor} /> : null}
    </View>
  </LinhaLista>;
}

/** Um só destino para a consulta geral e o histórico de um grupo. */
export default function HistoricoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId?: string | string[] }>();
  const origem = typeof grupoId === 'string' && grupoId ? grupoId : null;
  return <HistoricoConteudo key={origem ?? ''} origem={origem} />;
}

function HistoricoConteudo({ origem }: { origem: string | null }) {
  const { grupos, carregando, erro } = useGrupos();
  const [termo, setTermo] = useState('');
  const [soGalera, setSoGalera] = useState(origem);
  const [visao, setVisao] = useState<Visao>(origem ? 'encerrados' : 'todos');
  if (carregando || erro) return <EstadoDados />;

  const rotulados = rotularGrupos(grupos);
  const rotulos = new Map(rotulados.map((g) => [g.id, g.rotulo]));
  const galera = soGalera !== null && rotulos.has(soGalera) ? soGalera : null;
  const roles = rolesConsolidados(grupos);
  const base = roles.filter((role) => (galera === null || role.grupoId === galera)
    && (visao === 'todos' || (visao === 'encerrados') === (role.fimEm !== null)));
  const achados = buscarRoles(base, termo);
  const meses = agruparPorMes(achados);
  const vazioBusca = base.length > 0 && termo.trim().length > 0;
  const resetarFiltros = () => { setSoGalera(null); setVisao('todos'); setTermo(''); };

  return <Tela>
    <Bloco gap={space.md}>
      <Titulo>{origem ? 'Histórico do grupo' : 'Seus rolês'}</Titulo>
      <Campo rotulo="Buscar" placeholder="Rolê, galera ou pessoa" value={termo} onChangeText={setTermo}
        returnKeyType="search" autoCorrect={false} clearButtonMode="while-editing" />
      <Segmentado opcoes={VISOES} valor={visao} onChange={setVisao} />
      {grupos.length > 0 ? <FiltroOpcoes titulo="Grupo" todos="Todos os grupos" opcoes={rotulados.map((g) => ({
        id: g.id, nome: g.rotulo, avatar: <AvatarGrupo grupo={g} compacto />,
      }))} valor={galera} onChange={setSoGalera} /> : null}
      {base.length > 0 ? <Meta>{termo.trim()
        ? `${achados.length} de ${base.length} rolês`
        : `${base.length} ${base.length === 1 ? 'rolê' : 'rolês'}`}</Meta> : null}
    </Bloco>

    {achados.length === 0 ? (vazioBusca ? <EstadoVazio titulo="Nenhum rolê encontrado"
        descricao="Tente outro nome de rolê, grupo ou pessoa."
        acao={<Link titulo="Limpar busca" onPress={() => setTermo('')} />} />
        : <EstadoVazio {...ESTADO_VAZIO[visao]} acao={roles.length > 0
          ? <Link titulo="Ver todos os rolês" onPress={resetarFiltros} />
          : <Link titulo="Ver grupos" onPress={() => router.dismissTo('/grupos')} />} />)
        : meses.map((mes) => <Bloco key={mes.chave} gap={0}>
          <Folio>{mes.titulo.toUpperCase()}</Folio>
          {mes.roles.map((role, i) => <View key={JSON.stringify([role.grupoId, role.sessaoId])}>
            {i > 0 ? <Divisoria /> : null}
            <LinhaRole role={role} grupoRotulo={rotulos.get(role.grupoId) ?? role.turma} />
          </View>)}
        </Bloco>)}
  </Tela>;
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  identidade: { flexGrow: 1, flexShrink: 1, flexBasis: 180, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  textos: { flex: 1, minWidth: 0 },
  valor: { marginLeft: 'auto', maxWidth: '100%', flexShrink: 1 },
});
