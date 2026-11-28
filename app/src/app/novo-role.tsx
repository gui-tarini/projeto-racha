import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipPessoa } from '@/components/chip-pessoa';
import { Botao, Campo, EstadoDados, Feedback, Pagina, Texto, Titulo, TituloLista } from '@/components/mobile';
import { space } from '@/constants/racha';
import { iniciarSessao } from '@/domain/sessoes';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { nomePadraoRole, turmasRecentes } from '@/features/roles';
import { useAcao } from '@/features/use-acao';

const NOVA = '';
const TURMAS_VISIVEIS = 6;

/**
 * Começar um rolê: escolher a turma e tocar em um botão. Turma nova primeiro
 * recebe um nome e segue para adicionar as pessoas.
 */
function NovoRole({ turmaInicial }: { turmaInicial: string | null }) {
  const { grupos, criar, atualizar } = useGrupos();
  const [escolha, setEscolha] = useState(turmaInicial);
  const [nome, setNome] = useState('');
  const [verTodas, setVerTodas] = useState(false);
  const acao = useAcao();

  const turmas = turmasRecentes(grupos);
  const visiveis = verTodas ? turmas : turmas.filter((g, indice) => indice < TURMAS_VISIVEIS || g.id === escolha);
  const turma = grupos.find((g) => g.id === escolha);
  const nova = escolha === NOVA;
  const padrao = nomePadraoRole(new Date());

  function escolher(id: string) {
    setEscolha(id);
    setNome('');
  }

  function confirmar() {
    void acao.executar(async () => {
      if (nova) {
        const grupo = await criar({ id: criarId(), nome: nome.trim() });
        router.replace({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } });
        return;
      }
      const id = criarId();
      await atualizar(turma!.id, (g) => iniciarSessao(g, { id, nome: nome.trim() || padrao, inicioEm: new Date().toISOString() }));
      router.replace({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: turma!.id, sessaoId: id } });
    });
  }

  return <Pagina acaoPrincipal={<>
    <Feedback {...acao} />
    <Botao titulo={nova ? 'Criar turma e adicionar pessoas' : turma ? 'Começar agora' : 'Escolha a turma'}
      desabilitado={acao.executando || (!turma && !nova) || (nova && !nome.trim())} onPress={confirmar} />
  </>}>
    <Stack.Screen options={{ title: grupos.length > 0 && nova ? 'Nova turma' : 'Novo rolê' }} />
    <Titulo>{nova ? 'Quem vai rachar?' : 'Bora começar'}</Titulo>
    {turmas.length > 0 ? <View style={estilos.bloco}>
      <TituloLista>Com qual turma?</TituloLista>
      <View accessibilityRole="radiogroup" style={estilos.turmas}>
        {visiveis.map((g) => <ChipPessoa key={g.id} nome={g.nome} selecionado={escolha === g.id}
          desabilitado={acao.executando} onPress={() => escolher(g.id)} />)}
        <ChipPessoa nome="Nova turma" selecionado={nova} desabilitado={acao.executando} onPress={() => escolher(NOVA)} />
      </View>
      {turmas.length > visiveis.length ? <Botao titulo="Ver todas as turmas" secundario onPress={() => setVerTodas(true)} /> : null}
    </View> : null}
    {nova ? <Campo rotulo="Nome da turma" placeholder="Ex.: Praia de janeiro" value={nome} onChangeText={setNome} autoCapitalize="sentences" /> : null}
    {turma ? <View style={estilos.bloco}>
      <Campo rotulo="Nome do rolê (opcional)" placeholder={padrao} value={nome} onChangeText={setNome} />
      <Texto>{turma.sessoes.some((s) => s.fimEm === null)
        ? 'Essa turma já tem um rolê aberto. Este será outro.'
        : 'Começa no horário do aparelho.'}</Texto>
    </View> : null}
  </Pagina>;
}

export default function NovoRoleScreen() {
  const { grupoId, nova } = useLocalSearchParams<{ grupoId?: string; nova?: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  // Turma já definida pela tela anterior, única existente ou nenhuma (criar a primeira).
  const inicial = nova || grupos.length === 0 ? NOVA
    : grupos.find((g) => g.id === grupoId)?.id ?? (grupos.length === 1 ? grupos[0].id : null);
  return <NovoRole turmaInicial={inicial} />;
}

const estilos = StyleSheet.create({
  bloco: { gap: space.sm },
  turmas: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
