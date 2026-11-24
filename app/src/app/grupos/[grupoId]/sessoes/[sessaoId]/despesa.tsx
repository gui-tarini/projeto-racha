import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Botao, Campo, Escolha, EstadoDados, Feedback, Pagina, Secao, Texto, Titulo } from '@/components/mobile';
import { registrarDespesa, sugerirConsumidores } from '@/domain/despesas';
import type { Grupo, Sessao } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { reaisParaCentavos } from '@/features/valores';

function FormularioDespesa({ grupo, sessao, sugestaoInicial }: { grupo: Grupo; sessao: Sessao; sugestaoInicial: readonly string[] }) {
  const { atualizar } = useGrupos();
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [pagadorId, setPagadorId] = useState('');
  const [consumidores, setConsumidores] = useState<readonly string[]>(sugestaoInicial);
  const acao = useAcao();
  if (sessao.fimEm) return <Pagina><Texto>Esta sessão já foi encerrada. Consulte as despesas no histórico.</Texto></Pagina>;
  return <Pagina><Titulo>Nova despesa</Titulo><Texto>{sessao.nome} · {grupo.nome}</Texto>
    <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} />
    <Campo rotulo="Valor em reais" value={valor} onChangeText={setValor} keyboardType="decimal-pad" placeholder="0,00" />
    <Texto>Use vírgula ou ponto para os centavos, sem separador de milhares. A data e hora serão registradas ao confirmar.</Texto>
    <Secao titulo="Quem pagou?">{grupo.participantes.map((p) => <Escolha key={p.id} unica titulo={p.nome} selecionada={pagadorId === p.id} onPress={() => setPagadorId(p.id)} />)}</Secao>
    <Secao titulo="Quem consumiu?">
      <Texto>Os presentes foram sugeridos. Marque ou desmarque antes de confirmar; presença não comprova consumo. O pagador pode não consumir.</Texto>
      {grupo.participantes.map((p) => <Escolha key={p.id} titulo={p.nome} selecionada={consumidores.includes(p.id)} onPress={() => setConsumidores((ids) =>
        ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id])} />)}
      <Texto>Selecionados: {consumidores.length}. Rateio igualitário; a ordem da seleção define os centavos restantes.</Texto>
    </Secao>
    <Feedback {...acao} /><Botao titulo="Confirmar e salvar despesa" desabilitado={acao.executando}
      onPress={() => void acao.executar(async () => {
        if (!pagadorId) throw new Error('Selecione quem pagou.');
        if (consumidores.length === 0) throw new Error('Selecione ao menos um consumidor.');
        const valorCentavos = reaisParaCentavos(valor);
        await atualizar(grupo.id, (g) => registrarDespesa(g, {
          id: criarId(), sessaoId: sessao.id, descricao: descricao.trim(), valorCentavos,
          ocorridaEm: new Date().toISOString(), pagadorId, consumidoresIds: consumidores,
        }));
        router.back();
      })} />
  </Pagina>;
}

export default function DespesaScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  if (!grupo || !sessao) return <Pagina><Texto>Sessão não encontrada.</Texto></Pagina>;
  let sugestaoInicial: readonly string[];
  try {
    sugestaoInicial = sessao.fimEm ? [] : sugerirConsumidores(grupo, sessao.id, new Date().toISOString());
  } catch (falha) {
    return <Pagina><Feedback erro={falha instanceof Error ? falha.message : 'Não foi possível sugerir consumidores.'} />
      <Texto>Confira a data e hora do aparelho antes de continuar.</Texto></Pagina>;
  }
  return <FormularioDespesa key={sessao.id} grupo={grupo} sessao={sessao} sugestaoInicial={sugestaoInicial} />;
}
