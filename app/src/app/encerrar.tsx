import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { Grupo, Sessao } from '@/domain/modelos';
import { encerrarSessao } from '@/domain/sessoes';
import { contaDoRole } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao } from '@/ui/acao';
import { Canhoto } from '@/ui/canhoto';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { CabecalhoVoltar, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Titulo } from '@/ui/texto';
import { color, ESCALA_MAXIMA, typography } from '@/ui/tema';

function Encerrar({ grupo, sessao }: { grupo: Grupo; sessao: Sessao }) {
  const { atualizar, salvando } = useGrupos();
  const acao = useAcao();
  const semMovimento = useReducedMotion();
  const conta = contaDoRole(grupo, sessao.id);
  const despesas = conta.despesas.length;
  const pessoas = conta.saldos.length;
  const meta = `${despesas} ${despesas === 1 ? 'despesa' : 'despesas'} · ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`;
  const ocupado = salvando || acao.executando;

  /** Grava o fim da sessão e volta para ela. `false` = nada mudou. */
  async function encerrar(): Promise<boolean> {
    let gravou = false;
    await acao.executar(async () => {
      await atualizar(grupo.id, (g) => encerrarSessao(g, sessao.id, new Date().toISOString()));
      gravou = true;
    });
    if (gravou) router.back();
    return gravou;
  }

  return <Tela semCabecalho rodape={<Botao titulo="Cancelar e manter aberta" variante="secundario"
    desabilitado={ocupado} onPress={() => router.back()} />}>
    <CabecalhoVoltar sobre="Encerrar sessão" titulo={sessao.nome} />

    <Canhoto arraste={!semMovimento} desabilitado={ocupado} onRasgar={encerrar}>
      <View accessible accessibilityLabel={`Total da sessão: ${formatarCentavos(conta.totalCentavos)}, ${meta}`}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={estilos.rotulo}>Total da sessão</Text>
        <DinheiroDestaque centavos={conta.totalCentavos} cor={color.surface} style={estilos.total} />
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={estilos.meta}>{meta}</Text>
      </View>
    </Canhoto>

    <Apoio>Quem ainda não marcou saída sai junto, no horário do encerramento.</Apoio>
    <Aviso erro={acao.erro} />
    {semMovimento ? <Botao titulo="Encerrar sessão" carregando={ocupado} tituloCarregando="Encerrando…"
      onPress={() => void encerrar()} /> : null}
  </Tela>;
}

export default function EncerrarScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  if (!grupo || !sessao) return <NaoEncontrado oque="Este rolê" />;
  if (sessao.fimEm !== null) {
    return <Tela semCabecalho rodape={<Botao titulo="Voltar" onPress={() => router.back()} />}>
      <Titulo>Sessão encerrada</Titulo><Apoio>Os gastos continuam no histórico.</Apoio>
    </Tela>;
  }
  return <Encerrar grupo={grupo} sessao={sessao} />;
}

const estilos = StyleSheet.create({
  rotulo: { ...typography.label, color: color.surface },
  // Menor que o destaque padrão: a coluna divide o cartão com o canhoto.
  total: { fontSize: typography.amount.fontSize },
  meta: { ...typography.meta, color: color.surface },
});
