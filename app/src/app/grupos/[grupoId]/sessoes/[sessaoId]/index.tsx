import { router, useLocalSearchParams } from 'expo-router';

import { ListaDespesas } from '@/components/lista-despesas';
import { Botao, EstadoDados, Feedback, Pagina, Secao, Texto, Titulo } from '@/components/mobile';
import type { Grupo, Sessao } from '@/domain/modelos';
import { consultarPresentes, encerrarSessao, registrarEntrada, registrarSaida } from '@/domain/sessoes';
import { useGrupos } from '@/features/grupos-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarInstante } from '@/features/valores';

function DetalhesSessao({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const { atualizar } = useGrupos();
  const acao = useAcao();
  let presentes: Set<string>;
  try {
    presentes = new Set(consultarPresentes(grupo, sessao.id, sessao.fimEm ?? new Date().toISOString()).map((p) => p.id));
  } catch (falha) {
    return <Pagina><Titulo>{sessao.nome}</Titulo><Feedback erro={falha instanceof Error ? falha.message : 'Não foi possível consultar a presença.'} />
      <Texto>Confira a data e hora do aparelho antes de continuar.</Texto></Pagina>;
  }
  return <Pagina acaoPrincipal={!sessao.fimEm ? <Botao titulo="Nova despesa"
    desabilitado={grupo.participantes.length === 0} onPress={() => router.push({
      pathname: '/grupos/[grupoId]/sessoes/[sessaoId]/despesa', params: { grupoId: grupo.id, sessaoId: sessao.id },
    })} /> : undefined}><Titulo>{sessao.nome}</Titulo><Texto>{sessao.fimEm ? 'Sessão encerrada' : 'Sessão aberta'} · {grupo.nome}</Texto>
    <Texto>Início: {formatarInstante(sessao.inicioEm)}{sessao.fimEm ? `\nFim: ${formatarInstante(sessao.fimEm)}` : ''}</Texto>
    <Feedback {...acao} />
    <Botao titulo="Ver acertos do grupo" secundario onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
    <ListaDespesas grupo={grupo} sessaoId={sessao.id} />
    {!sessao.fimEm ? <>
      <Secao titulo={`Presentes: ${presentes.size}`}>
        {grupo.participantes.length === 0 ? <Texto>Volte ao grupo para cadastrar participantes.</Texto>
          : grupo.participantes.map((p) => <Botao key={p.id} secundario desabilitado={acao.executando}
            titulo={`${p.nome} · ${presentes.has(p.id) ? 'Presente — registrar saída' : 'Ausente — registrar entrada'}`}
            onPress={() => void acao.executar(() => atualizar(grupo.id, (g) => presentes.has(p.id)
              ? registrarSaida(g, sessao.id, p.id, new Date().toISOString())
              : registrarEntrada(g, sessao.id, p.id, new Date().toISOString())), 'Presença salva.')} />)}
      </Secao>
      <Secao titulo="Encerrar sessão"><Texto>Registre a saída de todos antes de encerrar. O histórico e as despesas serão preservados.</Texto>
        <Botao titulo="Encerrar sessão" secundario desabilitado={presentes.size > 0 || acao.executando}
          onPress={() => void acao.executar(() => atualizar(grupo.id, (g) => encerrarSessao(g, sessao.id, new Date().toISOString())), 'Sessão encerrada e salva.')} />
      </Secao>
    </> : null}
    <Secao titulo="Histórico de presença">{sessao.presencas.length === 0 ? <Texto>Nenhuma entrada registrada.</Texto>
      : sessao.presencas.map((p, indice) => <Texto key={indice}>{grupo.participantes.find((item) => item.id === p.participanteId)!.nome}{'\n'}
        Entrada: {formatarInstante(p.entradaEm)}{'\n'}Saída: {p.saidaEm ? formatarInstante(p.saidaEm) : 'Ainda presente'}</Texto>)}
    </Secao>
  </Pagina>;
}

export default function SessaoScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  return grupo && sessao ? <DetalhesSessao grupo={grupo} sessao={sessao} /> : <Pagina><Texto>Sessão não encontrada.</Texto></Pagina>;
}
