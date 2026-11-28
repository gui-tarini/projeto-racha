import { router } from 'expo-router';
import { useState } from 'react';

import { CartaoRole } from '@/components/cartao-role';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { Botao, Campo, EstadoDados, Feedback, Marca, Pagina, Texto, Titulo, TituloLista } from '@/components/mobile';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';

function contar(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/** Atalho para um grupo. Quem tem sessão aberta ganha o papel de destaque. */
function CartaoGrupo({ grupo }: { grupo: Grupo }) {
  const aberta = [...grupo.sessoes].reverse().find((s) => s.fimEm === null);
  return <CartaoRole destaque={Boolean(aberta)} rotulo={aberta ? 'Sessão aberta' : 'Rolê'} titulo={grupo.nome}
    detalhe={[aberta?.nome, contar(grupo.participantes.length, 'pessoa', 'pessoas')].filter(Boolean).join(' · ')}
    acao="Abrir rolê" onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } })} />;
}

export default function GruposScreen() {
  const { grupos, carregando, erro, criar } = useGrupos();
  const [nome, setNome] = useState('');
  const [pedido, setPedido] = useState(false);
  const acao = useAcao();
  if (carregando || erro) return <EstadoDados />;

  // Mais novos primeiro; os que têm sessão aberta sobem para o topo.
  const recentes = [...grupos].reverse();
  const abertos = recentes.filter((g) => g.sessoes.some((s) => s.fimEm === null));
  const outros = recentes.filter((g) => !abertos.includes(g));
  const semGrupos = grupos.length === 0;

  const formulario = <SuperficieComanda>
    <Campo rotulo="Nome do grupo" placeholder="Ex.: Praia de janeiro" value={nome} onChangeText={setNome} autoCapitalize="sentences" />
    <Feedback {...acao} />
    <Botao titulo="Criar grupo" desabilitado={acao.executando} onPress={() => void acao.executar(async () => {
      const grupo = await criar({ id: criarId(), nome: nome.trim() });
      setNome('');
      setPedido(false);
      router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } });
    })} />
    {semGrupos ? null : <Botao titulo="Cancelar" secundario desabilitado={acao.executando} onPress={() => setPedido(false)} />}
  </SuperficieComanda>;

  return <Pagina>
    <Marca />
    <Titulo>Qual é o rolê?</Titulo>
    <Texto>Bar, churrasco, praia ou viagem: anote quem pagou e quem consumiu. Tudo fica salvo neste aparelho.</Texto>
    {abertos.map((grupo) => <CartaoGrupo key={grupo.id} grupo={grupo} />)}
    {semGrupos ? <Texto>Sua primeira comanda está em branco. Dê um nome ao grupo para começar.</Texto> : null}
    {semGrupos || pedido ? formulario : <Botao titulo="Novo rolê" onPress={() => setPedido(true)} />}
    {outros.length > 0 ? <>
      <TituloLista>{abertos.length > 0 ? 'Outros rolês' : 'Seus rolês'}</TituloLista>
      {outros.map((grupo) => <CartaoGrupo key={grupo.id} grupo={grupo} />)}
    </> : null}
  </Pagina>;
}
