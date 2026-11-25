import { router } from 'expo-router';
import { useState } from 'react';

import { Botao, Campo, EstadoDados, Feedback, Marca, Pagina, Secao, Texto, Titulo } from '@/components/mobile';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';

export default function GruposScreen() {
  const { grupos, carregando, erro, criar } = useGrupos();
  const [nome, setNome] = useState('');
  const acao = useAcao();
  if (carregando || erro) return <EstadoDados />;
  return <Pagina><Marca /><Titulo>Cada parte fica clara.</Titulo><Texto>Registre quem pagou e quem consumiu. Seus grupos ficam salvos neste aparelho.</Texto>
    <Secao titulo="Seus grupos">{grupos.length === 0 ? <Texto>Nenhum grupo ainda. Crie o primeiro abaixo.</Texto>
      : grupos.map((grupo) => <Botao key={grupo.id} titulo={`${grupo.nome} · ${grupo.participantes.length} participantes`} secundario
        onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } })} />)}
    </Secao>
    <Secao titulo="Novo grupo"><Campo rotulo="Nome do grupo" value={nome} onChangeText={setNome} autoCapitalize="sentences" />
      <Feedback {...acao} /><Botao titulo="Criar grupo" desabilitado={acao.executando} onPress={() => void acao.executar(async () => {
        const grupo = await criar({ id: criarId(), nome: nome.trim() });
        setNome('');
        router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } });
      })} />
    </Secao>
  </Pagina>;
}
