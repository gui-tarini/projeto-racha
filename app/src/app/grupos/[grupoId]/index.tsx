import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { EditarNome } from '@/components/editar-nome';
import { Botao, Campo, EstadoDados, Feedback, Pagina, Secao, Texto, Titulo } from '@/components/mobile';
import { cadastrarParticipante, renomearGrupo, renomearParticipante } from '@/domain/grupos';
import type { Grupo } from '@/domain/modelos';
import { iniciarSessao } from '@/domain/sessoes';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { formatarInstante } from '@/features/valores';

function DetalhesGrupo({ grupo }: { grupo: Grupo }) {
  const { atualizar } = useGrupos();
  const [participante, setParticipante] = useState('');
  const [sessaoNome, setSessaoNome] = useState('');
  const cadastro = useAcao();
  const inicio = useAcao();
  return <Pagina><Titulo>{grupo.nome}</Titulo>
    <Texto>{grupo.participantes.length} participantes · {grupo.sessoes.length} sessões registradas</Texto>
    <Botao titulo="Ver resumo financeiro do grupo" onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id } })} />
    <Secao titulo="Adicionar participante"><Campo rotulo="Nome do participante" value={participante} onChangeText={setParticipante} />
      <Feedback {...cadastro} /><Botao titulo="Cadastrar participante" desabilitado={cadastro.executando} onPress={() => void cadastro.executar(async () => {
        await atualizar(grupo.id, (g) => cadastrarParticipante(g, { id: criarId(), nome: participante.trim() }));
        setParticipante('');
      }, 'Participante cadastrado.')} />
    </Secao>
    {grupo.participantes.length === 0 ? <Texto>Cadastre os participantes antes de lançar despesas. Cadastrar não registra presença.</Texto>
      : grupo.participantes.map((p) => <Secao key={p.id} titulo={p.nome}><EditarNome nome={p.nome} rotulo={`Nome de ${p.nome}`}
        salvar={(nome) => atualizar(grupo.id, (g) => renomearParticipante(g, p.id, nome))} /></Secao>)}
    <Secao titulo="Iniciar sessão"><Campo rotulo="Nome da sessão" value={sessaoNome} onChangeText={setSessaoNome} />
      <Texto>O início será registrado com a data e hora atuais do aparelho.</Texto><Feedback {...inicio} />
      <Botao titulo="Iniciar sessão" desabilitado={inicio.executando} onPress={() => void inicio.executar(async () => {
        const id = criarId();
        await atualizar(grupo.id, (g) => iniciarSessao(g, { id, nome: sessaoNome.trim(), inicioEm: new Date().toISOString() }));
        setSessaoNome('');
        router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: id } });
      })} />
    </Secao>
    <Secao titulo="Sessões e histórico">{grupo.sessoes.length === 0 ? <Texto>Nenhuma sessão registrada.</Texto>
      : [...grupo.sessoes].reverse().map((s) => <Botao key={s.id} secundario titulo={`${s.nome} · ${s.fimEm ? 'Encerrada' : 'Aberta'}\n${formatarInstante(s.inicioEm)}`}
        onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: s.id } })} />)}
    </Secao>
    <Secao titulo="Editar nome do grupo"><EditarNome nome={grupo.nome} rotulo="Nome do grupo" salvar={(nome) => atualizar(grupo.id, (g) => renomearGrupo(g, nome))} /></Secao>
  </Pagina>;
}

export default function GrupoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <DetalhesGrupo key={grupo.id} grupo={grupo} /> : <Pagina><Texto>Grupo não encontrado. Volte à lista de grupos.</Texto></Pagina>;
}
