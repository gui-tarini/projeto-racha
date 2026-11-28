import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { ChipPessoa } from '@/components/chip-pessoa';
import { LinhaPessoaControle } from '@/components/linha-pessoa-controle';
import { Botao, Campo, EstadoDados, Feedback, Pagina, Texto, TituloLista } from '@/components/mobile';
import { space } from '@/constants/racha';
import { registrarDespesa, sugerirConsumidores } from '@/domain/despesas';
import type { Grupo, Sessao } from '@/domain/modelos';
import { ratearPorCotas } from '@/domain/rateio-igualitario';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { reaisParaCentavos } from '@/features/valores';

/** Comanda do lançamento: valor, quem pagou e a parte de cada um na mesma lista. */
function FormularioDespesa({ grupo, sessao, sugestaoInicial }: { grupo: Grupo; sessao: Sessao; sugestaoInicial: readonly string[] }) {
  const { atualizar, salvando } = useGrupos();
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [pagadorId, setPagadorId] = useState('');
  const [consumidores, setConsumidores] = useState<readonly string[]>(sugestaoInicial);
  // Exceções valem só nesta conta; o cadastro da pessoa não muda.
  const [excecoes, setExcecoes] = useState<Readonly<Record<string, number>>>({});
  const acao = useAcao();
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const [erroValor, setErroValor] = useState<string | null>(null);
  if (sessao.fimEm) return <Pagina><Texto>Esta sessão já foi encerrada. Consulte as despesas no histórico.</Texto></Pagina>;

  const acompanhantes = (id: string) => excecoes[id] ?? grupo.participantes.find((p) => p.id === id)!.acompanhantes ?? 0;
  const cotas = consumidores.map((id) => 1 + acompanhantes(id));
  const totalCotas = cotas.reduce((soma, quantidade) => soma + quantidade, 0);
  let parcelas: ReturnType<typeof ratearPorCotas> = [];
  try {
    parcelas = ratearPorCotas(reaisParaCentavos(valor), consumidores, cotas);
  } catch {
    // Valor incompleto ou ninguém marcado: os erros aparecem ao tentar salvar.
  }

  function salvarDespesa() {
    setTentouSalvar(true);
    setErroValor(null);
    let valorCentavos: number | undefined;
    try {
      valorCentavos = reaisParaCentavos(valor);
    } catch (falha) {
      setErroValor(falha instanceof Error ? falha.message : 'Revise o valor da despesa.');
    }
    if (!pagadorId || consumidores.length === 0 || valorCentavos === undefined) return;
    const valorConfirmado = valorCentavos;
    void acao.executar(async () => {
      await atualizar(grupo.id, (g) => registrarDespesa(g, {
        id: criarId(), sessaoId: sessao.id, descricao: descricao.trim() || 'Gasto', valorCentavos: valorConfirmado,
        ocorridaEm: new Date().toISOString(), pagadorId, consumidoresIds: consumidores, cotas,
      }));
      router.back();
    });
  }
  // Repetido junto ao botão, porque o campo com erro pode estar fora da tela.
  const faltando = [
    erroValor && 'valor', !pagadorId && 'quem pagou', consumidores.length === 0 && 'quem consumiu',
  ].filter(Boolean).join(', ');

  return <Pagina acaoPrincipal={<>
    {tentouSalvar && faltando ? <Feedback erro={`Revise: ${faltando}.`} /> : null}
    <Feedback {...acao} />
    <Botao titulo={salvando ? 'Salvando…' : 'Salvar despesa'} desabilitado={acao.executando} onPress={salvarDespesa} />
  </>}>
    <CabecalhoComanda rotulo={`${sessao.nome} · ${grupo.nome}`} titulo="Nova despesa" />
    <View style={estilos.bloco}>
      <Campo rotulo="Valor total em reais" prefixo="R$" value={valor} onChangeText={(texto) => { setValor(texto); setErroValor(null); }}
        keyboardType="decimal-pad" placeholder="0,00" autoFocus />
      <Feedback erro={erroValor} />
      <Campo rotulo="O que foi? (opcional)" placeholder="Ex.: Gelo, carvão, gasolina" value={descricao} onChangeText={setDescricao} />
    </View>
    <View style={estilos.bloco}>
      <TituloLista>Quem pagou?</TituloLista>
      <View accessibilityRole="radiogroup" style={estilos.pagadores}>
        {grupo.participantes.map((p) => <ChipPessoa key={p.id} nome={p.nome} selecionado={pagadorId === p.id}
          desabilitado={salvando} onPress={() => setPagadorId(p.id)} />)}
      </View>
      {tentouSalvar && !pagadorId && <Feedback erro="Selecione quem pagou." />}
    </View>
    <View style={estilos.bloco}>
      <TituloLista>Quem rachou?</TituloLista>
      <Texto>{consumidores.length === 0 ? 'Toque em quem consumiu.'
        : `Divide em ${totalCotas} ${totalCotas === 1 ? 'cota' : 'cotas'}. +1 e − valem só nesta conta.`}</Texto>
      <View>{grupo.participantes.map((p) => {
        const marcado = consumidores.includes(p.id);
        return <LinhaPessoaControle key={p.id} nome={p.nome} marcado={marcado} desabilitado={salvando}
          estado={marcado ? undefined : 'Fora desta conta'} acompanhantes={marcado ? acompanhantes(p.id) : 0}
          centavos={parcelas.find((parcela) => parcela.participanteId === p.id)?.valorCentavos}
          onAlternar={() => setConsumidores((ids) => ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id])}
          onAcompanhantes={marcado ? (n) => setExcecoes((atuais) => ({ ...atuais, [p.id]: n })) : undefined} />;
      })}</View>
      {tentouSalvar && consumidores.length === 0 && <Feedback erro="Selecione pelo menos um consumidor." />}
    </View>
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

const estilos = StyleSheet.create({
  bloco: { gap: space.sm },
  pagadores: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
