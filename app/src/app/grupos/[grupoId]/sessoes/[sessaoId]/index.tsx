import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { ChipPessoa } from '@/components/chip-pessoa';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { ListaDespesas } from '@/components/lista-despesas';
import { Botao, EstadoDados, Feedback, Pagina, Saldo, Texto, Titulo, TituloLista } from '@/components/mobile';
import { sinaisDePessoa } from '@/components/pessoas';
import { TotalComanda } from '@/components/total-comanda';
import { space } from '@/constants/racha';
import { calcularResumoFinanceiro } from '@/domain/financeiro';
import type { Grupo, Sessao } from '@/domain/modelos';
import { consultarPresentes, encerrarSessao, registrarEntrada, registrarSaida } from '@/domain/sessoes';
import { somarCentavos } from '@/domain/validacoes';
import { useGrupos } from '@/features/grupos-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarInstante } from '@/features/valores';

function contar(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/** Lista de chamada: o toque na pessoa registra entrada ou saída. */
function Presenca({ grupo, sessao, presentes }: { grupo: Grupo; sessao: Sessao; presentes: ReadonlySet<string> }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  // Duas colunas para marcar rápido; com texto ampliado, uma pessoa por linha.
  const ampliado = useWindowDimensions().fontScale > 1.3;
  function alternar(participanteId: string) {
    const registrar = presentes.has(participanteId) ? registrarSaida : registrarEntrada;
    void acao.executar(() => atualizar(grupo.id, (g) => registrar(g, sessao.id, participanteId, new Date().toISOString())), 'Presença salva.');
  }
  return <View style={estilos.bloco}>
    <TituloLista>Quem tá agora: {presentes.size} de {grupo.participantes.length}</TituloLista>
    {grupo.participantes.length === 0 ? <Texto>Volte ao grupo para cadastrar a galera.</Texto>
      : <>
        <Texto>Toque para marcar chegada ou saída.</Texto>
        <View style={estilos.grade}>{grupo.participantes.map((p) => <View key={p.id} style={ampliado ? estilos.linhaInteira : estilos.coluna}>
          <ChipPessoa grade nome={p.nome} {...sinaisDePessoa(grupo.participantes, p)} presente={presentes.has(p.id)}
            acao={presentes.has(p.id) ? 'Registrar saída' : 'Registrar entrada'}
            desabilitado={salvando || acao.executando} onPress={() => alternar(p.id)} />
        </View>)}</View>
      </>}
    <Feedback {...acao} />
  </View>;
}

function Encerramento({ grupo, sessao, presentes }: { grupo: Grupo; sessao: Sessao; presentes: ReadonlySet<string> }) {
  const { atualizar } = useGrupos();
  const acao = useAcao();
  const faltaSair = grupo.participantes.filter((p) => presentes.has(p.id)).map((p) => p.nome);
  return <View style={estilos.bloco}>
    <TituloLista>Fim do rolê?</TituloLista>
    <Texto>{faltaSair.length > 0 ? `Falta marcar saída: ${faltaSair.join(', ')}.` : 'O histórico e as despesas ficam salvos.'}</Texto>
    <Feedback {...acao} />
    <Botao titulo="Encerrar sessão" secundario desabilitado={presentes.size > 0 || acao.executando}
      onPress={() => void acao.executar(() => atualizar(grupo.id, (g) => encerrarSessao(g, sessao.id, new Date().toISOString())), 'Sessão encerrada e salva.')} />
  </View>;
}

function DetalhesSessao({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const aberta = sessao.fimEm === null;
  const despesas = grupo.despesas.filter((item) => item.sessaoId === sessao.id);
  const resumo = calcularResumoFinanceiro({ ...grupo, despesas });
  const total = despesas.reduce((soma, item) => somarCentavos(soma, item.valorCentavos), 0);
  const pessoa = (id: string) => grupo.participantes.find((p) => p.id === id)!;
  const nome = (id: string) => pessoa(id).nome;
  let presentes: Set<string>;
  try {
    presentes = new Set(consultarPresentes(grupo, sessao.id, sessao.fimEm ?? new Date().toISOString()).map((p) => p.id));
  } catch (falha) {
    return <Pagina><Titulo>{sessao.nome}</Titulo><Feedback erro={falha instanceof Error ? falha.message : 'Não foi possível consultar a presença.'} />
      <Texto>Confira a data e hora do aparelho antes de continuar.</Texto></Pagina>;
  }
  return <Pagina acaoPrincipal={<>
    {aberta ? <Botao titulo="Nova despesa" desabilitado={grupo.participantes.length === 0} onPress={() => router.push({
      pathname: '/grupos/[grupoId]/sessoes/[sessaoId]/despesa', params: { grupoId: grupo.id, sessaoId: sessao.id },
    })} /> : null}
    <Botao titulo="Ver acertos do grupo" secundario={aberta}
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
  </>}>
    <CabecalhoComanda editorial titulo={sessao.nome} rotulo={`${aberta ? 'Sessão aberta' : 'Sessão encerrada'} · ${grupo.nome}`}>
      <Texto>Início: {formatarInstante(sessao.inicioEm)}{sessao.fimEm ? `\nFim: ${formatarInstante(sessao.fimEm)}` : ''}</Texto>
    </CabecalhoComanda>
    <TotalComanda tom="gasto" rotulo="Total da sessão" centavos={total} detalhe={contar(despesas.length, 'despesa', 'despesas')} />
    {aberta ? <Presenca grupo={grupo} sessao={sessao} presentes={presentes} /> : null}
    <ListaDespesas grupo={grupo} sessaoId={sessao.id} />
    {despesas.length > 0 ? <View style={estilos.bloco}>
      <TituloLista>Saldos nesta sessão</TituloLista>
      <SuperficieComanda>
        {resumo.map((item) => <Saldo key={item.participanteId}
          participante={nome(item.participanteId)} {...sinaisDePessoa(grupo.participantes, pessoa(item.participanteId))} centavos={item.saldoCentavos} />)}
      </SuperficieComanda>
      <Texto>Só desta sessão. Os acertos somam todas as sessões do grupo.</Texto>
    </View> : null}
    <ComandaExpansivel discreta titulo="Histórico de entradas e saídas">
      {sessao.presencas.length === 0 ? <Texto>Nenhuma entrada registrada.</Texto>
        : sessao.presencas.map((p, indice) => <Texto key={indice}>{nome(p.participanteId)}{'\n'}
          Entrada: {formatarInstante(p.entradaEm)}{'\n'}Saída: {p.saidaEm ? formatarInstante(p.saidaEm) : 'Ainda presente'}</Texto>)}
    </ComandaExpansivel>
    {aberta ? <Encerramento grupo={grupo} sessao={sessao} presentes={presentes} /> : null}
  </Pagina>;
}

export default function SessaoScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  return grupo && sessao ? <DetalhesSessao key={sessao.id} grupo={grupo} sessao={sessao} /> : <Pagina><Texto>Sessão não encontrada.</Texto></Pagina>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.sm },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Base de 45% + crescimento: cabem duas por linha; a última ímpar ocupa a linha toda.
  coluna: { flexBasis: '45%', flexGrow: 1 },
  linhaInteira: { width: '100%' },
});
