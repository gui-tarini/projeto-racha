import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AtalhoPessoa } from '@/components/atalho-pessoa';
import { Avatar } from '@/components/avatar';
import { Botao, Campo, Feedback, Texto, TituloLista } from '@/components/mobile';
import { nomeAcompanhante, nomesFrequentes, sinaisDePessoa } from '@/components/pessoas';
import { SeloAcompanhante, textoAcompanhantes } from '@/components/selo-acompanhante';
import { color, space, typography } from '@/constants/racha';
import { cadastrarParticipante } from '@/domain/grupos';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';

/** Só leitura: sem contorno, para não parecer um botão. */
function ListaPessoas({ grupo }: { grupo: Grupo }) {
  return <View style={estilos.turma}>{grupo.participantes.map((p) => {
    const { dependente, acompanhantes } = sinaisDePessoa(grupo.participantes, p);
    return <View key={p.id} accessible style={estilos.pessoa}
      accessibilityLabel={acompanhantes > 0 ? `${p.nome}, ${textoAcompanhantes(acompanhantes)}` : p.nome}>
      <Avatar nome={p.nome} dependente={dependente} />
      <Text style={estilos.nome}>{p.nome}</Text>
      <SeloAcompanhante quantidade={acompanhantes} />
    </View>;
  })}</View>;
}

/**
 * Adição em sequência: o teclado fica aberto, "Enter" ou o botão adicionam e o
 * campo limpa. Atalhos trazem quem já esteve em outros rolês.
 */
function Adicionar({ grupo, focar }: { grupo: Grupo; focar: boolean }) {
  const { grupos, atualizar, salvando } = useGrupos();
  const [nome, setNome] = useState('');
  const [levandoAcompanhante, setLevandoAcompanhante] = useState(false);
  const cadastro = useAcao();
  const ocupado = salvando || cadastro.executando;
  const frequentes = nomesFrequentes(grupos, grupo.id);
  // Acompanhante não leva acompanhante.
  const titulares = grupo.participantes.filter((p) => !sinaisDePessoa(grupo.participantes, p).dependente);

  function adicionar(novo: string, depois?: () => void) {
    void cadastro.executar(async () => {
      await atualizar(grupo.id, (g) => cadastrarParticipante(g, { id: criarId(), nome: novo }));
      depois?.();
    }, `Entrou na lista: ${novo}`);
  }
  function adicionarDigitado() {
    const digitado = nome.trim();
    if (ocupado) return;
    // Não apaga o que a pessoa começou a digitar enquanto gravava.
    adicionar(digitado, () => setNome((atual) => (atual.trim() === digitado ? '' : atual)));
  }

  return <View style={estilos.bloco}>
    {frequentes.length > 0 ? <>
      <Text style={estilos.rotulo}>De outros rolês</Text>
      <View style={estilos.atalhos}>{frequentes.map((item) => <AtalhoPessoa key={item} titulo={item}
        leitura={`Adicionar ${item}`} desabilitado={ocupado} onPress={() => adicionar(item)} />)}</View>
    </> : null}
    <Campo rotulo="Nome da pessoa" placeholder="Digite e toque em Enter" value={nome} onChangeText={setNome}
      autoFocus={focar} autoCapitalize="words" autoCorrect={false} returnKeyType="next" submitBehavior="submit"
      onSubmitEditing={adicionarDigitado} manterEditavel />
    <Feedback {...cadastro} />
    <Botao titulo="Adicionar" manterTeclado desabilitado={cadastro.executando || !nome.trim()} onPress={adicionarDigitado} />
    {titulares.length === 0 ? null : levandoAcompanhante ? <>
      <Text style={estilos.rotulo}>Acompanhante de quem?</Text>
      <View style={estilos.atalhos}>{titulares.map((p) => <AtalhoPessoa key={p.id} titulo={`1 de ${p.nome}`}
        leitura={`Adicionar acompanhante de ${p.nome}`} desabilitado={ocupado}
        onPress={() => adicionar(nomeAcompanhante(p.nome, grupo.participantes), () => setLevandoAcompanhante(false))} />)}</View>
      <Texto>Conta como outra pessoa, com saldo próprio.</Texto>
    </> : <Botao titulo="+1 acompanhante" secundario manterTeclado desabilitado={cadastro.executando}
      onPress={() => setLevandoAcompanhante(true)} />}
  </View>;
}

/** Pessoas do grupo. O painel de adição continua aberto para várias em seguida. */
export function Turma({ grupo }: { grupo: Grupo }) {
  const vazia = grupo.participantes.length === 0;
  // Rolê sem ninguém já abre o painel, sem teclado, para os atalhos ficarem à vista.
  const [painel, setPainel] = useState<'fechado' | 'inicial' | 'pedido'>(vazia ? 'inicial' : 'fechado');
  return <>
    <TituloLista>Quem está no rolê{vazia ? '' : `: ${grupo.participantes.length}`}</TituloLista>
    {vazia ? <Texto>Adicione quem vai rachar. Presença se marca na sessão.</Texto> : null}
    {/* O painel vem antes da lista: assim o campo não desce a cada nome e some atrás do teclado. */}
    {painel !== 'fechado' ? <Adicionar grupo={grupo} focar={painel === 'pedido'} /> : null}
    {vazia ? null : <ListaPessoas grupo={grupo} />}
    {painel === 'fechado' ? <Botao titulo="Adicionar pessoas" secundario onPress={() => setPainel('pedido')} />
      : vazia ? null : <Botao titulo="Pronto" secundario onPress={() => setPainel('fechado')} />}
  </>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.md },
  turma: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  nome: { ...typography.body, fontWeight: '600', color: color.ink, flexShrink: 1 },
  rotulo: { ...typography.label, color: color.ink },
});
