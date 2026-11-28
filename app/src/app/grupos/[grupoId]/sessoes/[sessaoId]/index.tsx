import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPessoaControle } from '@/components/linha-pessoa-controle';
import { ListaDespesas } from '@/components/lista-despesas';
import { Botao, EstadoDados, Feedback, Pagina, Saldo, Texto, Titulo, TituloLista } from '@/components/mobile';
import { acompanhantesNasContas, resumoPessoas } from '@/components/pessoas';
import { TotalComanda } from '@/components/total-comanda';
import { space } from '@/constants/racha';
import { calcularResumoFinanceiro } from '@/domain/financeiro';
import { definirAcompanhantes } from '@/domain/grupos';
import type { Grupo, Sessao } from '@/domain/modelos';
import { consultarPresentes, encerrarSessao, registrarEntrada, registrarSaida } from '@/domain/sessoes';
import { somarCentavos } from '@/domain/validacoes';
import { useGrupos } from '@/features/grupos-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarInstante } from '@/features/valores';

function contar(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/** Lista de chamada: o toque na pessoa registra entrada ou saída; o +1 vai junto. */
function Presenca({ grupo, sessao, presentes }: { grupo: Grupo; sessao: Sessao; presentes: ReadonlySet<string> }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  function alternar(participanteId: string) {
    const registrar = presentes.has(participanteId) ? registrarSaida : registrarEntrada;
    void acao.executar(() => atualizar(grupo.id, (g) => registrar(g, sessao.id, participanteId, new Date().toISOString())), 'Presença salva.');
  }
  const agora = grupo.participantes.filter((p) => presentes.has(p.id));
  return <View style={estilos.bloco}>
    <TituloLista>Quem tá agora: {resumoPessoas(agora)}</TituloLista>
    {grupo.participantes.length === 0 ? <Texto>Adicione a galera para marcar quem chegou.</Texto>
      : <View>{grupo.participantes.map((p) => <LinhaPessoaControle key={p.id} nome={p.nome}
        marcado={presentes.has(p.id)} estado={presentes.has(p.id) ? 'Presente' : 'Fora'}
        acompanhantes={p.acompanhantes ?? 0} desabilitado={salvando || acao.executando} onAlternar={() => alternar(p.id)}
        onAcompanhantes={(n) => void acao.executar(() => atualizar(grupo.id, (g) => definirAcompanhantes(g, p.id, n)))} />)}</View>}
    <Feedback {...acao} />
    <Botao titulo={grupo.participantes.length === 0 ? 'Adicionar pessoas' : 'Gerenciar a turma'} secundario
      onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } })} />
  </View>;
}

function Encerramento({ grupo, sessao, presentes }: { grupo: Grupo; sessao: Sessao; presentes: ReadonlySet<string> }) {
  const { atualizar } = useGrupos();
  const acao = useAcao();
  const aindaAqui = grupo.participantes.filter((p) => presentes.has(p.id)).map((p) => p.nome);
  return <View style={estilos.bloco}>
    <TituloLista>Fim do rolê?</TituloLista>
    <Texto>{aindaAqui.length > 0 ? `A saída de ${aindaAqui.join(', ')} fica no horário do encerramento. ` : ''}Despesas e histórico ficam salvos.</Texto>
    <Feedback {...acao} />
    <Botao titulo="Encerrar rolê" secundario desabilitado={acao.executando}
      onPress={() => void acao.executar(() => atualizar(grupo.id, (g) => encerrarSessao(g, sessao.id, new Date().toISOString())), 'Rolê encerrado e salvo.')} />
  </View>;
}

function DetalhesSessao({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const aberta = sessao.fimEm === null;
  const despesas = grupo.despesas.filter((item) => item.sessaoId === sessao.id);
  const resumo = calcularResumoFinanceiro({ ...grupo, despesas });
  const total = despesas.reduce((soma, item) => somarCentavos(soma, item.valorCentavos), 0);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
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
    <Botao titulo="Ver acertos da turma" secundario={aberta}
      onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
  </>}>
    <CabecalhoComanda editorial titulo={sessao.nome} rotulo={`${aberta ? 'Rolê aberto' : 'Rolê encerrado'} · ${grupo.nome}`}>
      <Texto>Início: {formatarInstante(sessao.inicioEm)}{sessao.fimEm ? `\nFim: ${formatarInstante(sessao.fimEm)}` : ''}</Texto>
    </CabecalhoComanda>
    <TotalComanda tom="gasto" rotulo="Total do rolê" centavos={total} detalhe={contar(despesas.length, 'despesa', 'despesas')} />
    {aberta ? <Presenca grupo={grupo} sessao={sessao} presentes={presentes} /> : null}
    <ListaDespesas grupo={grupo} sessaoId={sessao.id} />
    {despesas.length > 0 ? <View style={estilos.bloco}>
      <TituloLista>Saldos neste rolê</TituloLista>
      <SuperficieComanda>
        {resumo.map((item) => <Saldo key={item.participanteId}
          participante={nome(item.participanteId)} acompanhantes={acompanhantesNasContas(despesas, item.participanteId)} centavos={item.saldoCentavos} />)}
      </SuperficieComanda>
      <Texto>Só deste rolê. Os acertos somam todos os rolês da turma.</Texto>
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
  return grupo && sessao ? <DetalhesSessao key={sessao.id} grupo={grupo} sessao={sessao} /> : <Pagina><Texto>Rolê não encontrado.</Texto></Pagina>;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.sm },
});
