import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { LinhaPicotada } from '@/components/linha-picotada';
import { cadastrarParticipante, definirAcompanhantes } from '@/domain/grupos';
import type { Grupo, Sessao } from '@/domain/modelos';
import { registrarEntrada, registrarSaida } from '@/domain/sessoes';
import { contaDoRole, historicoDaGalera, presentesAgora, textoParaCompartilharSessao, type Conta, type LinhaSaldo } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { limparNome, nomeRepetido, resumoPessoas } from '@/features/pessoas';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos, valorInteiro } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { EstadoVazio } from '@/ui/estado-vazio';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Campo } from '@/ui/entrada';
import { Icone } from '@/ui/icone';
import { Avatar, ChipNome, Contador, LinhaPessoa } from '@/ui/pessoa';
import { Segmentado } from '@/ui/segmentado';
import { Bloco, CabecalhoVoltar, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Meta } from '@/ui/texto';
import { color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

type Visao = 'despesas' | 'saldos';

const VISOES = [{ valor: 'despesas', rotulo: 'Despesas' }, { valor: 'saldos', rotulo: 'Saldos' }] as const;

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

/** Linha de recibo: avatar, texto em duas linhas e valor em tinta neutra. */
function LinhaRecibo({ nome, acompanhantes, titulo, detalhe, valor, leitura }: {
  nome: string; acompanhantes?: number; titulo: string; detalhe: string; valor: string; leitura: string;
}) {
  return <View accessible accessibilityLabel={leitura} style={estilos.linha}>
    <Avatar nome={nome} acompanhantes={acompanhantes} />
    <View style={estilos.textos}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, { color: color.ink }]}>{titulo}</Text>
      <Meta>{detalhe}</Meta>
    </View>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.row, estilos.valor]}>{valor}</Text>
  </View>;
}

function Despesas({ grupo, conta, aberta }: { grupo: Grupo; conta: Conta; aberta: boolean }) {
  if (conta.despesas.length === 0) {
    const descricao = !aberta ? 'A comanda foi encerrada sem gastos.'
      : grupo.participantes.length > 0 ? 'Toque em Nova despesa para registrar o primeiro gasto.'
        : 'Adicione uma pessoa em Na mesa para poder lançar gastos.';
    return <EstadoVazio titulo="Nenhuma despesa ainda" descricao={descricao} />;
  }
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  return <View>
    {[...conta.despesas].reverse().map((d, i) => {
      const detalhe = `${nome(d.pagadorId)} pagou · ${plural(d.consumidoresIds.length, 'consumidor', 'consumidores')}`;
      return <View key={d.id}>
        {i > 0 ? <LinhaPicotada cor={color.border} /> : null}
        <LinhaRecibo nome={nome(d.pagadorId)} titulo={d.descricao} detalhe={detalhe} valor={valorInteiro(d.valorCentavos)}
          leitura={`${d.descricao}, ${formatarCentavos(d.valorCentavos)}, ${detalhe}`} />
      </View>;
    })}
  </View>;
}

/** Pago menos consumido, só desta sessão. O sinal diz o lado; a cor não. */
function saldoComSinal(saldoCentavos: number) {
  return `${saldoCentavos > 0 ? '+' : ''}${valorInteiro(saldoCentavos)}`;
}

function leituraSaldo(linha: LinhaSaldo) {
  const valor = formatarCentavos(Math.abs(linha.saldoCentavos));
  const situacao = linha.saldoCentavos > 0 ? `tem ${valor} a receber`
    : linha.saldoCentavos < 0 ? `tem ${valor} a pagar` : 'está zerado';
  return `Saldo original das despesas desta sessão: ${linha.nome} ${situacao}. Pagou ${formatarCentavos(linha.pagoCentavos)}, consumiu ${formatarCentavos(linha.consumoCentavos)}. Pagamentos posteriores são acertados no grupo.`;
}

function Saldos({ conta }: { conta: Conta }) {
  return <Bloco gap={space.xs}>
    <Meta>Saldo original das despesas desta sessão, antes dos pagamentos e ajustes do grupo. Para saber o que ainda falta pagar, veja o saldo pendente do grupo.</Meta>
    {conta.saldos.length === 0 ? <Apoio>Ninguém nesta sessão ainda.</Apoio> : conta.saldos.map((linha, i) => <View key={linha.participanteId}>
      {i > 0 ? <LinhaPicotada cor={color.border} /> : null}
      <LinhaRecibo nome={linha.nome} acompanhantes={linha.acompanhantes} titulo={linha.nome}
        detalhe={`pagou ${valorInteiro(linha.pagoCentavos)} · consumiu ${valorInteiro(linha.consumoCentavos)}`}
        valor={saldoComSinal(linha.saldoCentavos)} leitura={leituraSaldo(linha)} />
    </View>)}
  </Bloco>;
}

/**
 * Quem está na mesa. Tocar na pessoa marca chegada/saída; o −/+ ajusta o
 * acompanhante dela (vale para as próximas despesas).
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
      setErroNome(`${nome} já é do grupo: toque no nome acima.`);
      return;
    }
    const id = criarId();
    void acao.executar(async () => {
      await atualizar(grupo.id, (g) => registrarEntrada(cadastrarParticipante(g, { id, nome }), sessao.id, id, agora()));
      setNovo('');
    });
  }

  return <ComandaExpansivel titulo="Na mesa" abertaInicial={naMesa.length === 0}
    resumo={<Meta>{naMesa.length === 0 ? 'Ninguém marcado agora.' : resumoPessoas(naMesa)}</Meta>}>
    {naMesa.map((p) => <LinhaPessoa key={p.id} nome={p.nome} acompanhantes={p.acompanhantes ?? 0} marcado
      estado="Tá na mesa · toque se saiu" desabilitado={ocupado} onAlternar={() => alternar(p.id)}
      direita={<Contador nome={p.nome} valor={p.acompanhantes ?? 0} desabilitado={ocupado}
        onChange={(n) => void acao.executar(() => atualizar(grupo.id, (g) => definirAcompanhantes(g, p.id, n)))} />} />)}
    {fora.length > 0 ? <View style={estilos.fora}>
      <Meta>Chegou alguém?</Meta>
      <View style={estilos.chips}>
        {fora.map((p) => <ChipNome key={p.id} adicionar nome={p.nome} desabilitado={ocupado} onPress={() => alternar(p.id)} />)}
      </View>
    </View> : null}
    <View style={estilos.fora}>
      <Campo rotulo="Chamar gente nova" placeholder="Nome" value={novo} erro={erroNome} maxLength={40} autoCapitalize="words"
        returnKeyType="done" onChangeText={(t) => { setNovo(t); setErroNome(null); }} onSubmitEditing={chamar} />
      {novo.trim() ? <Botao titulo={`Pôr ${limparNome(novo)} na mesa`} variante="secundario" compacto manterTeclado carregando={acao.executando} onPress={chamar} /> : null}
    </View>
    <Aviso erro={acao.erro} />
  </ComandaExpansivel>;
}

function Comanda({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const { salvando, historicos } = useGrupos();
  const compartilhamento = useAcao();
  const historico = historicoDaGalera(grupo, historicos);
  const [visao, setVisao] = useState<Visao>('despesas');
  const aberta = sessao.fimEm === null;
  const conta = contaDoRole(grupo, sessao.id);
  let presentes: ReadonlySet<string> = new Set();
  let erroPresenca: string | null = null;
  try {
    presentes = presentesAgora(grupo, sessao, new Date().toISOString());
  } catch (falha) {
    erroPresenca = falha instanceof Error ? falha.message : 'Não foi possível ver quem está na mesa.';
  }
  const meta = `${plural(conta.despesas.length, 'despesa', 'despesas')} · ${plural(conta.saldos.length, 'pessoa', 'pessoas')}`;
  const parametros = { grupoId: grupo.id, sessaoId: sessao.id };

  const rodape = aberta ? <>
    <Botao titulo="+ Nova despesa" desabilitado={grupo.participantes.length === 0 || salvando}
      dica={grupo.participantes.length === 0 ? 'Chame alguém para a mesa primeiro' : undefined}
      onPress={() => router.push({ pathname: '/despesa', params: parametros })} />
    <Botao titulo="Arrastar a aba pra encerrar" variante="secundario" dica="Abre a tela de encerrar a sessão"
      icone={<Icone nome="puxar" cor={color.action} tamanho={18} />}
      onPress={() => router.push({ pathname: '/encerrar', params: parametros })} />
  </> : <>
    <Botao titulo="Mandar a conta no grupo" carregando={compartilhamento.executando} tituloCarregando="Abrindo…"
      onPress={() => void compartilhamento.executar(() => Share.share({ message: textoParaCompartilharSessao(grupo, sessao.id, historico) }))} />
    <Botao titulo="Acertos do grupo" variante="secundario"
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
  </>;

  return <Tela semCabecalho rodape={rodape}>
    <Bloco gap={space.xs}>
      <CabecalhoVoltar sobre={aberta ? 'Sessão aberta' : 'Sessão encerrada'} titulo={sessao.nome} />
      <View style={estilos.origem}>
        <AvatarGrupo grupo={grupo} compacto />
        <Meta style={estilos.origemNome}>{grupo.nome}</Meta>
      </View>
      <Link titulo="Ver o grupo" onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } })} />
    </Bloco>

    <View accessible accessibilityLabel={`Total da sessão: ${formatarCentavos(conta.totalCentavos)}, ${meta}`} style={estilos.total}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, { color: color.surface }]}>Total da sessão</Text>
      <DinheiroDestaque centavos={conta.totalCentavos} cor={color.surface} />
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.surface }]}>{meta}</Text>
    </View>

    {erroPresenca ? <Aviso erro={`${erroPresenca} Confira a data e hora do aparelho.`} /> : null}
    <Aviso erro={compartilhamento.erro} />
    {aberta && !erroPresenca ? <NaMesa grupo={grupo} sessao={sessao} presentes={presentes} /> : null}

    <Bloco>
      <Segmentado opcoes={VISOES} valor={visao} onChange={setVisao} />
      {visao === 'despesas' ? <Despesas grupo={grupo} conta={conta} aberta={aberta} /> : <>
        <Saldos conta={conta} />
        <Link titulo="Ver saldo pendente do grupo" onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
      </>}
    </Bloco>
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
  origem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  origemNome: { flexShrink: 1, minWidth: 0 },
  total: { padding: space.lg, gap: space.xs, borderRadius: radius.card, backgroundColor: color.action },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  valor: { marginLeft: 'auto', color: color.ink },
  fora: { gap: space.sm, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
