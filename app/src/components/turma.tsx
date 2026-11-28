import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AtalhoPessoa } from '@/components/atalho-pessoa';
import { LinhaPessoaControle } from '@/components/linha-pessoa-controle';
import { Botao, Campo, Feedback, Texto, TituloLista } from '@/components/mobile';
import { nomesFrequentes } from '@/components/pessoas';
import { color, space, typography } from '@/constants/racha';
import { cadastrarParticipante, definirAcompanhantes } from '@/domain/grupos';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';

/** Quem vem acompanhado ajusta o +1 na própria linha. */
function ListaPessoas({ grupo }: { grupo: Grupo }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  return <View>
    {grupo.participantes.map((p) => <LinhaPessoaControle key={p.id} nome={p.nome} acompanhantes={p.acompanhantes ?? 0}
      desabilitado={salvando || acao.executando}
      onAcompanhantes={(n) => void acao.executar(() => atualizar(grupo.id, (g) => definirAcompanhantes(g, p.id, n)))} />)}
    <Feedback {...acao} />
  </View>;
}

/**
 * Adição em sequência: o teclado fica aberto, "Enter" ou o botão adicionam e o
 * campo limpa. Atalhos trazem quem já esteve em outros rolês.
 */
function Adicionar({ grupo, focar }: { grupo: Grupo; focar: boolean }) {
  const { grupos, atualizar, salvando } = useGrupos();
  const [nome, setNome] = useState('');
  const cadastro = useAcao();
  const ocupado = salvando || cadastro.executando;
  const frequentes = nomesFrequentes(grupos, grupo.id);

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
  </View>;
}

/** Pessoas do grupo. O painel de adição continua aberto para várias em seguida. */
export function Turma({ grupo }: { grupo: Grupo }) {
  const vazia = grupo.participantes.length === 0;
  // Rolê sem ninguém já abre o painel, sem teclado, para os atalhos ficarem à vista.
  const [painel, setPainel] = useState<'fechado' | 'inicial' | 'pedido'>(vazia ? 'inicial' : 'fechado');
  return <>
    <TituloLista>Quem está no rolê{vazia ? '' : `: ${grupo.participantes.length}`}</TituloLista>
    {vazia ? <Texto>Adicione quem vai rachar. Presença se marca na sessão.</Texto>
      : <Texto>Veio acompanhado? Toque em +1: a parte extra entra na conta da própria pessoa.</Texto>}
    {/* O painel vem antes da lista: assim o campo não desce a cada nome e some atrás do teclado. */}
    {painel !== 'fechado' ? <Adicionar grupo={grupo} focar={painel === 'pedido'} /> : null}
    {vazia ? null : <ListaPessoas grupo={grupo} />}
    {painel === 'fechado' ? <Botao titulo="Adicionar pessoas" secundario onPress={() => setPainel('pedido')} />
      : vazia ? null : <Botao titulo="Pronto" secundario onPress={() => setPainel('fechado')} />}
  </>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.md },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  rotulo: { ...typography.label, color: color.ink },
});
