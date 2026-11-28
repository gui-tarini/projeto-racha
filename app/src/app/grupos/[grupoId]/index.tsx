import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { CartaoRole } from '@/components/cartao-role';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { EditarNome } from '@/components/editar-nome';
import { LinhaPicotada } from '@/components/linha-picotada';
import { Botao, Campo, EstadoDados, Feedback, Pagina, Texto, TituloLista } from '@/components/mobile';
import { color, space, typography } from '@/constants/racha';
import { cadastrarParticipante, renomearGrupo, renomearParticipante } from '@/domain/grupos';
import type { Grupo, Sessao } from '@/domain/modelos';
import { iniciarSessao } from '@/domain/sessoes';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { formatarInstante } from '@/features/valores';

function CartaoSessao({ sessao }: { sessao: Sessao }) {
  const aberta = sessao.fimEm === null;
  return <CartaoRole destaque={aberta} rotulo={aberta ? 'Sessão aberta' : 'Sessão encerrada'} titulo={sessao.nome}
    detalhe={`Início: ${formatarInstante(sessao.inicioEm)}`} acao="Abrir sessão"
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: sessao.grupoId, sessaoId: sessao.id } })} />;
}

/** Formulário de sessão: aberto no primeiro uso; depois, só quando a pessoa pede. */
function NovaSessao({ grupo }: { grupo: Grupo }) {
  const { atualizar } = useGrupos();
  const [nome, setNome] = useState('');
  const [pedido, setPedido] = useState(false);
  const inicio = useAcao();
  const primeira = grupo.sessoes.length === 0 && grupo.participantes.length > 0;
  const temAberta = grupo.sessoes.some((s) => s.fimEm === null);
  if (!primeira && !pedido) return <Botao titulo="Nova sessão" secundario={temAberta} onPress={() => setPedido(true)} />;
  return <View style={estilos.bloco}>
    <Campo rotulo="Nome da sessão" placeholder="Ex.: Churras de sábado" value={nome} onChangeText={setNome} />
    <Texto>O início será registrado com a data e hora atuais do aparelho.</Texto>
    <Feedback {...inicio} />
    <Botao titulo="Iniciar sessão" desabilitado={inicio.executando} onPress={() => void inicio.executar(async () => {
      const id = criarId();
      await atualizar(grupo.id, (g) => iniciarSessao(g, { id, nome: nome.trim(), inicioEm: new Date().toISOString() }));
      setNome('');
      setPedido(false);
      router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: id } });
    })} />
    {primeira ? null : <Botao titulo="Cancelar" secundario desabilitado={inicio.executando} onPress={() => setPedido(false)} />}
  </View>;
}

/** Pessoas do grupo. O formulário continua aberto para cadastrar várias em seguida. */
function Turma({ grupo }: { grupo: Grupo }) {
  const { atualizar } = useGrupos();
  const [nome, setNome] = useState('');
  const [pedido, setPedido] = useState(false);
  const cadastro = useAcao();
  const vazia = grupo.participantes.length === 0;
  return <>
    <TituloLista>Quem está no rolê</TituloLista>
    {vazia ? <Texto>Cadastre os participantes antes de lançar despesas. Cadastrar não registra presença.</Texto>
      // Só leitura: sem contorno, para não parecer um botão.
      : <View style={estilos.turma}>{grupo.participantes.map((p) => <View key={p.id} style={estilos.pessoa}>
        <Avatar nome={p.nome} />
        <Text style={estilos.nomePessoa}>{p.nome}</Text>
      </View>)}</View>}
    {vazia || pedido ? <View style={estilos.bloco}>
      <Campo rotulo="Nome do participante" value={nome} onChangeText={setNome} />
      <Feedback {...cadastro} />
      <Botao titulo="Cadastrar participante" desabilitado={cadastro.executando} onPress={() => void cadastro.executar(async () => {
        await atualizar(grupo.id, (g) => cadastrarParticipante(g, { id: criarId(), nome: nome.trim() }));
        setNome('');
        setPedido(true);
      }, 'Participante cadastrado.')} />
      {vazia ? null : <Botao titulo="Concluir cadastro" secundario desabilitado={cadastro.executando} onPress={() => setPedido(false)} />}
    </View> : <Botao titulo="Adicionar pessoa" secundario onPress={() => setPedido(true)} />}
    {/* Espaço reservado: o domínio ainda não atribui a parte de uma pessoa a outra. */}
    <Texto>Vai com acompanhante? Por enquanto, cada pessoa cadastrada tem o próprio saldo.</Texto>
  </>;
}

function DetalhesGrupo({ grupo }: { grupo: Grupo }) {
  const { atualizar } = useGrupos();
  const recentes = [...grupo.sessoes].reverse();
  const abertas = recentes.filter((s) => s.fimEm === null);
  const encerradas = recentes.filter((s) => s.fimEm !== null);
  const comecando = grupo.sessoes.length === 0;
  const sessoes = <NovaSessao key="nova-sessao" grupo={grupo} />;
  const turma = <Turma key="turma" grupo={grupo} />;

  return <Pagina acaoPrincipal={<Botao titulo="Ver acertos do grupo" secundario
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />}>
    <CabecalhoComanda editorial rotulo="Rolê" titulo={grupo.nome}>
      <Texto>Pessoas: {grupo.participantes.length} · Sessões: {grupo.sessoes.length}</Texto>
    </CabecalhoComanda>
    {abertas.map((s) => <CartaoSessao key={s.id} sessao={s} />)}
    {/* No começo, primeiro a turma; depois, primeiro o que está acontecendo. */}
    {comecando ? [turma, sessoes] : [sessoes, turma]}
    {encerradas.length > 0 ? <>
      <TituloLista>Histórico</TituloLista>
      <View>{encerradas.map((s) => <CartaoSessao key={s.id} sessao={s} />)}</View>
    </> : null}
    <ComandaExpansivel discreta titulo="Editar nomes">
      <EditarNome nome={grupo.nome} rotulo="Nome do grupo" salvar={(nome) => atualizar(grupo.id, (g) => renomearGrupo(g, nome))} />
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
  return grupo ? <DetalhesGrupo key={grupo.id} grupo={grupo} /> : <Pagina><Texto>Grupo não encontrado. Volte à lista de grupos.</Texto></Pagina>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.md },
  turma: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  nomePessoa: { ...typography.body, fontWeight: '600', color: color.ink, flexShrink: 1 },
  edicao: { gap: space.sm },
});
