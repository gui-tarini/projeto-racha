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
  const { atualizar, salvando } = useGrupos();
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [pagadorId, setPagadorId] = useState('');
  const [consumidores, setConsumidores] = useState<readonly string[]>(sugestaoInicial);
  const acao = useAcao();
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const [erroValor, setErroValor] = useState<string | null>(null);
  if (sessao.fimEm) return <Pagina><Texto>Esta sessão já foi encerrada. Consulte as despesas no histórico.</Texto></Pagina>;
  function salvarDespesa() {
    setTentouSalvar(true);
    setErroValor(null);
    let valorCentavos: number | undefined;
    try {
      valorCentavos = reaisParaCentavos(valor);
    } catch (falha) {
      setErroValor(falha instanceof Error ? falha.message : 'Revise o valor da despesa.');
    }
    if (!descricao.trim() || !pagadorId || consumidores.length === 0 || valorCentavos === undefined) return;
    const valorConfirmado = valorCentavos;
    void acao.executar(async () => {
      await atualizar(grupo.id, (g) => registrarDespesa(g, {
        id: criarId(), sessaoId: sessao.id, descricao: descricao.trim(), valorCentavos: valorConfirmado,
        ocorridaEm: new Date().toISOString(), pagadorId, consumidoresIds: consumidores,
      }));
      router.back();
    });
  }

  return <Pagina acaoPrincipal={<>
    <Feedback {...acao} />
    <Botao titulo={salvando ? 'Salvando…' : 'Salvar despesa'} desabilitado={acao.executando} onPress={salvarDespesa} />
  </>}><Titulo>Nova despesa</Titulo><Texto>{sessao.nome} · {grupo.nome}</Texto>
    <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} />
    {tentouSalvar && !descricao.trim() && <Feedback erro="Informe uma descrição para identificar a despesa." />}
    <Campo rotulo="Valor total em reais" value={valor} onChangeText={(texto) => { setValor(texto); setErroValor(null); }} keyboardType="decimal-pad" placeholder="0,00" />
    <Feedback erro={erroValor} />
    <Texto>Use vírgula ou ponto para os centavos, sem separador de milhares. A data e hora serão registradas ao confirmar.</Texto>
    <Secao titulo="Quem pagou?">{grupo.participantes.map((p) => <Escolha key={p.id} unica titulo={p.nome} selecionada={pagadorId === p.id} onPress={() => setPagadorId(p.id)} />)}
      {tentouSalvar && !pagadorId && <Feedback erro="Selecione quem pagou." />}
    </Secao>
    <Secao titulo="Quem consumiu?">
      <Texto>Os presentes foram sugeridos. Marque ou desmarque antes de confirmar; presença não comprova consumo. O pagador pode não consumir.</Texto>
      {grupo.participantes.map((p) => <Escolha key={p.id} titulo={p.nome} selecionada={consumidores.includes(p.id)} onPress={() => setConsumidores((ids) =>
        ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id])} />)}
      {tentouSalvar && consumidores.length === 0 && <Feedback erro="Selecione pelo menos um consumidor." />}
      <Texto>Selecionados: {consumidores.length}. Rateio igualitário; a ordem da seleção define os centavos restantes.</Texto>
    </Secao>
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
