import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CabecalhoComanda } from '@/components/cabecalho-comanda';
import { ChipPessoa } from '@/components/chip-pessoa';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { LinhaPessoa } from '@/components/linha-pessoa';
import { LinhaPicotada } from '@/components/linha-picotada';
import { Botao, Campo, EstadoDados, Feedback, Pagina, Texto, TituloLista } from '@/components/mobile';
import { sinaisDePessoa } from '@/components/pessoas';
import { space } from '@/constants/racha';
import { registrarDespesa, sugerirConsumidores } from '@/domain/despesas';
import type { Grupo, Sessao } from '@/domain/modelos';
import { ratearIgualmente } from '@/domain/rateio-igualitario';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { reaisParaCentavos } from '@/features/valores';

/** Mostra a divisão antes de salvar. As parcelas vêm do mesmo rateio do domínio. */
function PreviaRateio({ grupo, valor, pagadorId, consumidores }: {
  grupo: Grupo; valor: string; pagadorId: string; consumidores: readonly string[];
}) {
  let parcelas: ReturnType<typeof ratearIgualmente> | null = null;
  try {
    parcelas = ratearIgualmente(reaisParaCentavos(valor), consumidores);
  } catch {
    // Valor incompleto ou ninguém marcado: os erros aparecem ao tentar salvar.
  }
  const pessoa = (id: string) => grupo.participantes.find((p) => p.id === id)!;
  const fora = grupo.participantes.filter((p) => !consumidores.includes(p.id)).map((p) => p.nome);
  const sobrouCentavo = parcelas?.some((parcela) => parcela.valorCentavos !== parcelas[0].valorCentavos);
  return <SuperficieComanda>
    <TituloLista>Como fica o racha</TituloLista>
    <Texto>{pagadorId ? `${pessoa(pagadorId).nome} pagou` : 'Falta quem pagou'} · {consumidores.length > 0 ? `divide por ${consumidores.length}` : 'ninguém marcado'}</Texto>
    <LinhaPicotada />
    {parcelas ? parcelas.map((parcela) => <LinhaPessoa key={parcela.participanteId}
      nome={pessoa(parcela.participanteId).nome} {...sinaisDePessoa(grupo.participantes, pessoa(parcela.participanteId))}
      centavos={parcela.valorCentavos} />)
      : <Texto>Informe o valor e marque quem consumiu.</Texto>}
    {fora.length > 0 ? <><LinhaPicotada /><Texto>Fora desta conta: {fora.join(', ')}</Texto></> : null}
    {sobrouCentavo ? <Texto>Centavo que sobra segue a ordem de marcação.</Texto> : null}
  </SuperficieComanda>;
}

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
  // Repetido junto ao botão, porque o campo com erro pode estar fora da tela.
  const faltando = [
    !descricao.trim() && 'descrição', erroValor && 'valor', !pagadorId && 'quem pagou', consumidores.length === 0 && 'quem consumiu',
  ].filter(Boolean).join(', ');

  return <Pagina acaoPrincipal={<>
    {tentouSalvar && faltando ? <Feedback erro={`Revise: ${faltando}.`} /> : null}
    <Feedback {...acao} />
    <Botao titulo={salvando ? 'Salvando…' : 'Salvar despesa'} desabilitado={acao.executando} onPress={salvarDespesa} />
  </>}>
    <CabecalhoComanda rotulo={`${sessao.nome} · ${grupo.nome}`} titulo="Nova despesa" />
    <View style={estilos.bloco}>
      <Campo rotulo="O que foi?" placeholder="Ex.: Gelo, carvão, gasolina" value={descricao} onChangeText={setDescricao} />
      {tentouSalvar && !descricao.trim() && <Feedback erro="Informe uma descrição para identificar a despesa." />}
    </View>
    <View style={estilos.bloco}>
      <Campo rotulo="Valor total em reais" prefixo="R$" value={valor} onChangeText={(texto) => { setValor(texto); setErroValor(null); }}
        keyboardType="decimal-pad" placeholder="0,00" />
      <Feedback erro={erroValor} />
      <Texto>Ex.: 100 ou 100,50 (sem ponto de milhar)</Texto>
    </View>
    <View style={estilos.bloco}>
      <TituloLista>Quem pagou?</TituloLista>
      <View accessibilityRole="radiogroup" style={estilos.pagadores}>
        {grupo.participantes.map((p) => <View key={p.id} style={estilos.pagador}>
          <ChipPessoa nome={p.nome} {...sinaisDePessoa(grupo.participantes, p)} selecionavel unica selecionado={pagadorId === p.id} desabilitado={salvando}
            onPress={() => setPagadorId(p.id)} />
        </View>)}
      </View>
      {tentouSalvar && !pagadorId && <Feedback erro="Selecione quem pagou." />}
    </View>
    <View style={estilos.bloco}>
      <TituloLista>Quem consumiu?</TituloLista>
      <Texto>Presentes já vêm marcados. Desmarque quem não consumiu.</Texto>
      {grupo.participantes.map((p) => <ChipPessoa key={p.id} nome={p.nome} {...sinaisDePessoa(grupo.participantes, p)} selecionavel presente={sugestaoInicial.includes(p.id)}
        selecionado={consumidores.includes(p.id)} desabilitado={salvando} onPress={() => setConsumidores((ids) =>
          ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id])} />)}
      {tentouSalvar && consumidores.length === 0 && <Feedback erro="Selecione pelo menos um consumidor." />}
    </View>
    <PreviaRateio grupo={grupo} valor={valor} pagadorId={pagadorId} consumidores={consumidores} />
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
  pagador: { maxWidth: '100%' },
});
