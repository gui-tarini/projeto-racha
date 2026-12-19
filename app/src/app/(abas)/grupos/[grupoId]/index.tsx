import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cadastrarParticipante, definirAcompanhantes, renomearGrupo, renomearParticipante } from '@/domain/grupos';
import type { Grupo, Participante } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { limparNome, nomeRepetido, nomesFrequentes, resumoPessoas } from '@/features/pessoas';
import { formatarData, rolesAbertos, rolesEncerrados } from '@/features/roles';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { Campo, Divisoria, LinhaLista } from '@/ui/entrada';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Avatar, ChipNome, Contador } from '@/ui/pessoa';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Corpo, Editorial, Folio, Meta, Secao } from '@/ui/texto';
import { ALVO, color, ESCALA_MAXIMA, fonte, space } from '@/ui/tema';

/** Nome tocável que vira campo; salvar ou desistir sem sair da lista. */
function NomeEditavel({ valor, rotulo, onSalvar, desabilitado, estilo = 'pessoa' }: {
  valor: string; rotulo: string; onSalvar: (nome: string) => Promise<unknown>; desabilitado: boolean; estilo?: 'pessoa' | 'titulo';
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor);
  const acao = useAcao();
  if (!editando) {
    return <Pressable accessibilityRole="button" accessibilityLabel={valor} accessibilityHint={`Toque para ${rotulo.toLowerCase()}`}
      disabled={desabilitado} onPress={() => { setTexto(valor); setEditando(true); }} style={estilos.nomeToque}>
      {estilo === 'titulo' ? <Editorial>{valor}</Editorial>
        : <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.corpo, { fontWeight: '700' }]}>{valor}</Text>}
    </Pressable>;
  }
  const salvar = () => {
    const nome = limparNome(texto);
    if (!nome || nome === valor) { setEditando(false); return; }
    void acao.executar(async () => { await onSalvar(nome); setEditando(false); });
  };
  return <View style={{ gap: space.sm, flexGrow: 1, flexBasis: 220 }}>
    <Campo rotulo={rotulo} value={texto} onChangeText={setTexto} autoFocus maxLength={60} returnKeyType="done" onSubmitEditing={salvar} />
    <View style={estilos.linhaAcoes}>
      <Botao titulo="Salvar" compacto manterTeclado carregando={acao.executando} onPress={salvar} />
      <Link titulo="Desistir" onPress={() => setEditando(false)} />
    </View>
    <Aviso erro={acao.erro} />
  </View>;
}

function Pessoa({ grupo, pessoa }: { grupo: Grupo; pessoa: Participante }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  return <View style={estilos.pessoa}>
    <Avatar nome={pessoa.nome} acompanhantes={pessoa.acompanhantes ?? 0} />
    <View style={estilos.pessoaNome}>
      <NomeEditavel valor={pessoa.nome} rotulo={`Renomear ${pessoa.nome}`} desabilitado={salvando}
        onSalvar={(nome) => atualizar(grupo.id, (g) => renomearParticipante(g, pessoa.id, nome))} />
    </View>
    <Contador nome={pessoa.nome} valor={pessoa.acompanhantes ?? 0} desabilitado={salvando || acao.executando}
      onChange={(n) => void acao.executar(() => atualizar(grupo.id, (g) => definirAcompanhantes(g, pessoa.id, n)))} />
    {acao.erro ? <View style={{ flexBasis: '100%' }}><Aviso erro={acao.erro} /></View> : null}
  </View>;
}

function Galera({ grupo }: { grupo: Grupo }) {
  const { grupos, atualizar, salvando } = useGrupos();
  const adicionar = useAcao();
  const [novo, setNovo] = useState('');
  const [erroNome, setErroNome] = useState<string | null>(null);
  const aberto = rolesAbertos([grupo])[0];
  const fechados = rolesEncerrados([grupo]);
  const sugestoes = nomesFrequentes(grupos, grupo.id, 6);

  function incluir(nomeDigitado: string) {
    const nome = limparNome(nomeDigitado);
    if (!nome) return;
    if (nomeRepetido(grupo.participantes.map((p) => p.nome), nome)) { setErroNome(`${nome} já está na galera.`); return; }
    void adicionar.executar(async () => {
      await atualizar(grupo.id, (g) => cadastrarParticipante(g, { id: criarId(), nome }));
      setNovo('');
    });
  }

  return <Tela rodape={<>
    {aberto ? <Botao titulo="Voltar pro rolê aberto"
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: aberto.sessaoId } })} />
      : <Botao titulo="Começar rolê com essa galera" onPress={() => router.push({ pathname: '/novo-role', params: { grupoId: grupo.id } })} />}
    <Botao titulo="Quem paga quem" variante="secundario" onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
  </>}>
    <Bloco gap={space.xs}>
      <Folio>GRUPO</Folio>
      <View style={estilos.identidade}>
        <AvatarGrupo grupo={grupo} />
        <View style={estilos.identidadeTextos}>
          <NomeEditavel estilo="titulo" valor={grupo.nome} rotulo="Renomear galera" desabilitado={salvando}
            onSalvar={(nome) => atualizar(grupo.id, (g) => renomearGrupo(g, nome))} />
          <Meta>{resumoPessoas(grupo.participantes)}</Meta>
        </View>
      </View>
    </Bloco>

    <Bloco gap={space.xs}>
      <Secao>Pessoas</Secao>
      <Apoio>O +1 fica na pessoa e entra nas próximas contas. Gastos já lançados não mudam.</Apoio>
      {grupo.participantes.map((p, i) => <View key={p.id}>{i > 0 ? <Divisoria /> : null}<Pessoa grupo={grupo} pessoa={p} /></View>)}
      <View style={{ gap: space.sm, marginTop: space.md }}>
        <Campo rotulo="Adicionar pessoa" placeholder="Nome" value={novo} erro={erroNome} maxLength={40} autoCapitalize="words"
          returnKeyType="done" onChangeText={(t) => { setNovo(t); setErroNome(null); }} onSubmitEditing={() => incluir(novo)} />
        {novo.trim() ? <Botao titulo={`Adicionar ${limparNome(novo)}`} variante="secundario" compacto manterTeclado carregando={adicionar.executando} onPress={() => incluir(novo)} /> : null}
        {sugestoes.length > 0 ? <View style={estilos.chips}>
          {sugestoes.map((nome) => <ChipNome key={nome} adicionar nome={nome} desabilitado={salvando} onPress={() => incluir(nome)} />)}
        </View> : null}
        <Aviso erro={adicionar.erro} />
      </View>
    </Bloco>

    <Bloco gap={space.xs}>
      <Secao>Rolês</Secao>
      {fechados.length === 0 && !aberto ? <EstadoVazio titulo="Nenhum rolê por aqui"
        descricao="Comece um rolê com essa galera para registrar os gastos." /> : null}
      {[...(aberto ? [aberto] : []), ...fechados.slice(0, 3)].map((role, i) => <View key={role.sessaoId}>
        {i > 0 ? <Divisoria /> : null}
        <LinhaLista rotulo={`${role.nome}, ${role.fimEm ? `fechado em ${formatarData(role.fimEm)}` : 'aberto'}, ${formatarCentavos(role.totalCentavos)}`}
          onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: role.sessaoId } })}>
          <Corpo style={{ fontWeight: '700' }}>{role.nome}</Corpo>
          <Meta>{`${role.fimEm ? formatarData(role.fimEm) : 'Aberto agora'} · ${formatarCentavos(role.totalCentavos)}`}</Meta>
        </LinhaLista>
      </View>)}
      {fechados.length > 3 ? <Link titulo={`Ver os ${fechados.length} no histórico`}
        onPress={() => router.push({ pathname: '/grupos/historico', params: { grupoId: grupo.id } })} /> : null}
    </Bloco>
  </Tela>;
}

export default function GaleraScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <Galera grupo={grupo} /> : <NaoEncontrado oque="Esta galera" />;
}

const estilos = StyleSheet.create({
  identidade: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  identidadeTextos: { flex: 1, minWidth: 0, gap: space.xs },
  pessoa: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.sm, paddingVertical: space.sm },
  pessoaNome: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  nomeToque: { minHeight: ALVO, justifyContent: 'center', borderBottomWidth: 1, borderStyle: 'dashed', borderColor: color.border, alignSelf: 'flex-start' },
  linhaAcoes: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
