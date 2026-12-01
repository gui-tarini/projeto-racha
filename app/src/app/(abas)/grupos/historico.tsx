import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useGrupos } from '@/features/grupos-contexto';
import { agruparPorMes, buscarRoles, formatarData, rolesEncerrados, type Role } from '@/features/roles';
import { formatarCentavos } from '@/features/valores';
import { Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { Dinheiro } from '@/ui/dinheiro';
import { Campo, Divisoria, LinhaLista } from '@/ui/entrada';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Bloco, EstadoDados, Tela } from '@/ui/tela';
import { Editorial, Folio, Meta, Titulo } from '@/ui/texto';
import { space } from '@/ui/tema';

function LinhaRole({ role }: { role: Role }) {
  const quem = role.participantes.length > 0 ? role.participantes.join(', ') : 'sem presença marcada';
  return <LinhaLista rotulo={`${role.nome}, ${role.turma}, ${formatarData(role.fimEm!)}, ${formatarCentavos(role.totalCentavos)}. ${quem}`}
    dica="Abre a comanda fechada"
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } })}>
    <View style={estilos.linha}>
      <View style={estilos.identidade}>
        <AvatarGrupo grupo={{ id: role.grupoId, nome: role.turma }} />
        <View style={estilos.textos}>
          <Editorial linha>{role.nome}</Editorial>
          <Meta>{`${role.turma} · ${formatarData(role.fimEm!)}`}</Meta>
          <Meta>{quem}</Meta>
        </View>
      </View>
      <Dinheiro centavos={role.totalCentavos} style={estilos.valor} />
    </View>
  </LinhaLista>;
}

/** Rolês fechados, por mês, com busca por rolê, galera ou pessoa. */
export default function HistoricoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId?: string }>();
  const { grupos, carregando, erro } = useGrupos();
  const [termo, setTermo] = useState('');
  const [soGalera, setSoGalera] = useState(grupoId ?? null);
  if (carregando || erro) return <EstadoDados />;

  const galera = grupos.find((g) => g.id === soGalera);
  const base = rolesEncerrados(galera ? [galera] : grupos);
  const achados = buscarRoles(base, termo);
  const meses = agruparPorMes(achados);

  return <Tela>
    <Bloco gap={space.md}>
      <Titulo>Histórico</Titulo>
      <Campo rotulo="Buscar" placeholder="Rolê, galera ou pessoa" value={termo} onChangeText={setTermo}
        returnKeyType="search" autoCorrect={false} clearButtonMode="while-editing" />
      {galera ? <View style={estilos.filtro}>
        <Meta>{`Só da galera ${galera.nome}`}</Meta>
        <Link titulo="Ver todas" onPress={() => setSoGalera(null)} />
      </View> : null}
      {base.length > 0 ? <Meta>{termo.trim() ? `${achados.length} de ${base.length} rolês` : `${base.length} ${base.length === 1 ? 'rolê fechado' : 'rolês fechados'}`}</Meta> : null}
    </Bloco>

    {base.length === 0 ? <EstadoVazio titulo="Nenhum rolê encerrado"
      descricao={galera ? 'As comandas fechadas dessa galera aparecem aqui.' : 'Quando você fechar uma comanda, ela aparece aqui.'}
      acao={<Link titulo="Ver grupos" onPress={() => router.dismissTo('/grupos')} />} />
      : achados.length === 0 ? <EstadoVazio titulo="Nenhum rolê encontrado"
        descricao="Tente outro nome de rolê, grupo ou pessoa."
        acao={<Link titulo="Limpar busca" onPress={() => setTermo('')} />} />
        : meses.map((mes) => <Bloco key={mes.chave} gap={0}>
          <Folio>{mes.titulo.toUpperCase()}</Folio>
          {mes.roles.map((role, i) => <View key={`${role.grupoId}/${role.sessaoId}`}>
            {i > 0 ? <Divisoria /> : null}
            <LinhaRole role={role} />
          </View>)}
        </Bloco>)}
  </Tela>;
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  identidade: { flexGrow: 1, flexShrink: 1, flexBasis: 180, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  textos: { flex: 1, minWidth: 0 },
  valor: { marginLeft: 'auto' },
  filtro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
});
