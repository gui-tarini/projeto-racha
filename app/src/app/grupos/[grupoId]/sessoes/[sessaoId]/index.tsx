import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { cadastrarParticipante, definirAcompanhantes } from '@/domain/grupos';
import type { Grupo, Sessao } from '@/domain/modelos';
import { encerrarSessao, registrarEntrada, registrarSaida } from '@/domain/sessoes';
import { contaDoRole, presentesAgora, textoParaCompartilhar, type Conta } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { limparNome, nomeRepetido, resumoPessoas } from '@/features/pessoas';
import { formatarData, formatarHora } from '@/features/roles';
import { useAcao } from '@/features/use-acao';
import { Aviso, Botao, Link } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Campo, Divisoria } from '@/ui/entrada';
import { ChipNome, Contador, LinhaPessoa } from '@/ui/pessoa';
import { LinhaAcerto, LinhaValor, Picotado, Recibo, Saldo } from '@/ui/recibo';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Editorial, Folio, Meta, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

/**
 * Quem está na mesa. Tocar na pessoa marca chegada/saída; o −/+ ajusta o
 * acompanhante dela (vale para os próximos gastos). Quem é da galera mas
 * não está aqui aparece como atalho de um toque.
 */
function NaMesa({ grupo, sessao, presentes }: { grupo: Grupo; sessao: Sessao; presentes: ReadonlySet<string> }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  const [novo, setNovo] = useState('');
  const [erroNome, setErroNome] = useState<string | null>(null);
  const agora = () => new Date().toISOString();
  const naMesa = grupo.participantes.filter((p) => presentes.has(p.id));
  const fora = grupo.participantes.filter((p) => !presentes.has(p.id));
  const ocupado = salvando || acao.executando;

  function alternar(id: string) {
    const registrar = presentes.has(id) ? registrarSaida : registrarEntrada;
    void acao.executar(() => atualizar(grupo.id, (g) => registrar(g, sessao.id, id, agora())));
  }

  function chamar() {
    const nome = limparNome(novo);
    if (!nome) return;
    if (nomeRepetido(grupo.participantes.map((p) => p.nome), nome)) {
      setErroNome(`${nome} já é da galera: toque no nome abaixo.`);
      return;
    }
    const id = criarId();
    void acao.executar(async () => {
      await atualizar(grupo.id, (g) => registrarEntrada(cadastrarParticipante(g, { id, nome }), sessao.id, id, agora()));
      setNovo('');
    });
  }

  return <Bloco gap={space.xs}>
    <Secao>Na mesa</Secao>
    <Meta>{naMesa.length === 0 ? 'Ninguém marcado agora.' : resumoPessoas(naMesa)}</Meta>
    {naMesa.map((p) => <LinhaPessoa key={p.id} nome={p.nome} acompanhantes={p.acompanhantes ?? 0} marcado
      estado="Tá na mesa · toque se saiu" desabilitado={ocupado} onAlternar={() => alternar(p.id)}
      direita={<Contador nome={p.nome} valor={p.acompanhantes ?? 0} desabilitado={ocupado}
        onChange={(n) => void acao.executar(() => atualizar(grupo.id, (g) => definirAcompanhantes(g, p.id, n)))} />} />)}
    {fora.length > 0 ? <View style={estilos.fora}>
      <Meta>Chegou alguém?</Meta>
      <View style={estilos.chips}>
        {fora.map((p) => <ChipNome key={p.id} adicionar nome={p.nome}
          desabilitado={ocupado} onPress={() => alternar(p.id)} />)}
      </View>
    </View> : null}
    <View style={estilos.chamar}>
      <Campo rotulo="Chamar gente nova" placeholder="Nome" value={novo} erro={erroNome} maxLength={40} autoCapitalize="words"
        returnKeyType="done" onChangeText={(t) => { setNovo(t); setErroNome(null); }} onSubmitEditing={chamar} />
      {novo.trim() ? <Botao titulo={`Pôr ${limparNome(novo)} na mesa`} variante="secundario" compacto carregando={acao.executando} onPress={chamar} /> : null}
    </View>
    <Aviso erro={acao.erro} />
  </Bloco>;
}

function Gastos({ grupo, conta }: { grupo: Grupo; conta: Conta }) {
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  if (conta.despesas.length === 0) {
    return <Bloco gap={space.xs}><Secao>Gastos</Secao><Apoio>Nada lançado ainda. A primeira rodada é de quem?</Apoio></Bloco>;
  }
  return <Bloco gap={space.xs}>
    <Secao>Gastos</Secao>
    {[...conta.despesas].reverse().map((d, i) => <View key={d.id}>
      {i > 0 ? <Divisoria /> : null}
      <LinhaValor rotulo={d.descricao} centavos={d.valorCentavos}
        detalhe={`${nome(d.pagadorId)} pagou · ${plural(d.consumidoresIds.length, 'pessoa dividiu', 'pessoas dividiram')} · ${formatarHora(d.ocorridaEm)}`} />
    </View>)}
  </Bloco>;
}

function ComoTaAConta({ conta, aberto }: { conta: Conta; aberto: boolean }) {
  if (conta.despesas.length === 0) return null;
  return <Bloco gap={space.xs}>
    <Secao>{aberto ? 'Como tá a conta' : 'Quem paga quem'}</Secao>
    {conta.acertos.length === 0 ? <Apoio>Ninguém deve ninguém neste rolê.</Apoio>
      : conta.acertos.map((a, i) => <LinhaAcerto key={i} acerto={a} />)}
    <Divisoria />
    {conta.saldos.map((linha) => <Saldo key={linha.participanteId} linha={linha} />)}
    <Meta>Só este rolê. O acerto final soma todos os rolês da galera.</Meta>
  </Bloco>;
}

function Comanda({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const { atualizar, salvando } = useGrupos();
  const fechar = useAcao();
  const [confirmando, setConfirmando] = useState(false);
  const aberto = sessao.fimEm === null;
  const conta = contaDoRole(grupo, sessao.id);
  let presentes: ReadonlySet<string> = new Set();
  let erroPresenca: string | null = null;
  try {
    presentes = presentesAgora(grupo, sessao, new Date().toISOString());
  } catch (falha) {
    erroPresenca = falha instanceof Error ? falha.message : 'Não foi possível ver quem está na mesa.';
  }
  const naMesa = grupo.participantes.filter((p) => presentes.has(p.id));
  const estiveram = grupo.participantes.filter((p) => sessao.presencas.some((x) => x.participanteId === p.id));
  const parametros = { grupoId: grupo.id, sessaoId: sessao.id };

  function encerrar() {
    void fechar.executar(async () => {
      await atualizar(grupo.id, (g) => encerrarSessao(g, sessao.id, new Date().toISOString()));
      setConfirmando(false);
    }, 'Conta fechada. Agora é só acertar.');
  }

  const rodapeAberto = confirmando ? <>
    <Apoio>{naMesa.length > 0 ? `Fechar agora? ${naMesa.map((p) => p.nome).join(', ')} saem junto, no horário de agora.` : 'Fechar a conta agora?'} Dá pra ver tudo depois no histórico.</Apoio>
    <Aviso erro={fechar.erro} />
    <Botao titulo="Fechar a conta" variante="perigo" carregando={fechar.executando} tituloCarregando="Fechando…" onPress={encerrar} />
    <Botao titulo="Continuar rolando" variante="secundario" onPress={() => setConfirmando(false)} />
  </> : <>
    <Botao titulo="Lançar gasto" desabilitado={grupo.participantes.length === 0 || salvando}
      dica={grupo.participantes.length === 0 ? 'Chame alguém para a mesa primeiro' : undefined}
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]/despesa', params: parametros })} />
    <Link titulo="Fechar a conta" dica="Pede confirmação antes" onPress={() => setConfirmando(true)} />
  </>;

  const rodapeFechado = <>
    <Aviso mensagem={fechar.mensagem} />
    <Botao titulo="Mandar a conta no grupo" onPress={() => void Share.share({ message: textoParaCompartilhar(sessao.nome, conta) })} />
    <Botao titulo="Acerto da galera inteira" variante="secundario"
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
  </>;

  return <Tela rodape={aberto ? rodapeAberto : rodapeFechado}>
    <Bloco gap={space.sm}>
      <Folio>{`${aberto ? 'ROLÊ ABERTO' : 'CONTA FECHADA'} · ${grupo.nome}`.toUpperCase()}</Folio>
      <Editorial>{sessao.nome}</Editorial>
      <Meta>{aberto ? `Desde ${formatarHora(sessao.inicioEm)} de ${formatarData(sessao.inicioEm)}`
        : `${formatarData(sessao.inicioEm)}, das ${formatarHora(sessao.inicioEm)} às ${formatarHora(sessao.fimEm!)}`}</Meta>
    </Bloco>

    <Recibo>
      <Meta>Total da comanda</Meta>
      <DinheiroDestaque centavos={conta.totalCentavos} />
      <Picotado />
      <Meta>{`${plural(conta.despesas.length, 'gasto', 'gastos')} · ${aberto ? `${resumoPessoas(naMesa)} na mesa` : `${resumoPessoas(estiveram)} passaram`}`}</Meta>
    </Recibo>

    {erroPresenca ? <Aviso erro={`${erroPresenca} Confira a data e hora do aparelho.`} /> : null}
    {aberto && !erroPresenca ? <NaMesa grupo={grupo} sessao={sessao} presentes={presentes} /> : null}
    <Gastos grupo={grupo} conta={conta} />
    <ComoTaAConta conta={conta} aberto={aberto} />
  </Tela>;
}

export default function ComandaScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  return grupo && sessao ? <Comanda key={sessao.id} grupo={grupo} sessao={sessao} /> : <NaoEncontrado oque="Este rolê" />;
}

const estilos = StyleSheet.create({
  fora: { gap: space.sm, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chamar: { gap: space.sm, marginTop: space.md },
});
