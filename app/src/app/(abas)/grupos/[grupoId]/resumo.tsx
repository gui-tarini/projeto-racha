import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Share, StyleSheet, View } from 'react-native';

import type { ModalidadeAcertoFlexivel } from '@/domain/acerto-flexivel';
import { temDeclaracaoPendente } from '@/domain/acertos';
import type { DadosEventoAcerto } from '@/domain/modelos-acertos';
import type { Grupo } from '@/domain/modelos';
import { otimizarTransferencias } from '@/domain/otimizacao-transferencias';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { OperacaoPendente, PropostaAjuste } from '@/components/decisao-acerto';
import { HistoricoAcertosGrupo } from '@/components/historico-acertos';
import { PagamentoAcerto } from '@/components/pagamento-acerto';
import { apresentarTransferencias, estadoFinanceiro, painelDeAcertos, podeProporAjuste, ROTULOS_EVENTOS } from '@/features/acertos-apresentacao';
import { historicoDaGalera, textoParaCompartilharAcertoFlexivel } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { textoAcompanhantes } from '@/features/pessoas';
import { euNoGrupo } from '@/features/quem-sou';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Divisoria } from '@/ui/entrada';
import { Avatar } from '@/ui/pessoa';
import { LinhaAcerto, LinhaAcertoFlexivel, Picotado, Recibo } from '@/ui/recibo';
import { Segmentado } from '@/ui/segmentado';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Editorial, Folio, Meta, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

/**
 * O acerto da galera: primeiro "quem paga quem", que é o que todo mundo quer
 * saber; os saldos explicam a conta logo abaixo. Nada é pago pelo app.
 */
function Acertos({ grupo, abrirHistorico }: { grupo: Grupo; abrirHistorico: boolean }) {
  const { historicos, registrarAcerto, salvando } = useGrupos();
  const quemSou = useQuemSou();
  const eu = euNoGrupo(grupo, quemSou.escolhas);
  const [modalidade, setModalidade] = useState<ModalidadeAcertoFlexivel>('exato');
  const [estrategia, setEstrategia] = useState<'atual' | 'auto'>('atual');
  const [mensagem, setMensagem] = useState<{ id: string; texto: string } | null>(null);
  const compartilhamento = useAcao();
  const historico = historicoDaGalera(grupo, historicos);
  const { conta, saldos, operacoes, estado } = useMemo(() => painelDeAcertos(grupo, historico), [grupo, historico]);
  const plano = useMemo(() => otimizarTransferencias(grupo.id, saldos), [grupo.id, saldos]);
  const economia = plano.transferenciasAtuais.length - plano.transferencias.length;
  const otimizado = estrategia === 'auto' && economia > 0;
  if (estrategia === 'auto' && !otimizado) setEstrategia('atual');
  const transferencias = otimizado ? plano.transferencias : plano.transferenciasAtuais;
  const propostas = useMemo(() => apresentarTransferencias(grupo, transferencias, modalidade), [grupo, transferencias, modalidade]);
  const autorId = quemSou.carregando ? undefined : eu?.id;
  const pendentes = operacoes.filter((o) => o.estado === 'declarado' || o.estado === 'proposto');
  const escopo = useRef({ ativo: true });
  useEffect(() => {
    const atual = escopo.current;
    atual.ativo = true;
    return () => { atual.ativo = false; };
  }, []);
  const rolesComGasto = new Set(conta.despesas.map((d) => d.sessaoId)).size;
  const abertos = grupo.sessoes.filter((s) => s.fimEm === null).length;

  async function registrar(dados: DadosEventoAcerto) {
    if (!escopo.current.ativo || quemSou.carregando || eu?.id !== dados.autorId) {
      throw new Error('O participante escolhido mudou. Confira “Quem é você?” antes de registrar.');
    }
    setMensagem(null);
    await registrarAcerto(grupo.id, dados);
    if (escopo.current.ativo) setMensagem({ id: dados.id, texto: ROTULOS_EVENTOS[dados.tipo] });
  }

  return <Tela rodape={conta.despesas.length > 0 ? <Botao titulo="Mandar no grupo"
    carregando={compartilhamento.executando} tituloCarregando="Abrindo…"
    onPress={() => void compartilhamento.executar(() => Share.share({
      message: textoParaCompartilharAcertoFlexivel(grupo.nome, conta, propostas, modalidade)
        + (otimizado ? `\nPlano simplificado: ${plano.transferencias.length} transferências. Plano atual: ${plano.transferenciasAtuais.length}.` : ''),
    }))} /> : undefined}>
    <Bloco gap={space.xs}>
      <Folio>QUEM PAGA QUEM</Folio>
      <View style={estilos.identidade}>
        <AvatarGrupo grupo={grupo} />
        <Editorial style={estilos.grupoNome}>{grupo.nome}</Editorial>
      </View>
    </Bloco>

    <Recibo>
      <Meta>Gasto total da galera</Meta>
      <DinheiroDestaque centavos={conta.totalCentavos} />
      <Picotado />
      <Meta>{`${rolesComGasto} ${rolesComGasto === 1 ? 'rolê com gasto' : 'rolês com gasto'} · ${conta.despesas.length} ${conta.despesas.length === 1 ? 'gasto' : 'gastos'}`}</Meta>
      {conta.despesas.length > 0 ? <Secao>{estado}</Secao> : null}
    </Recibo>

    <Bloco gap={space.xs}>
      <Meta>{autorId ? `Você é: ${eu?.nome} neste grupo.` : quemSou.nome
        ? `O nome ${quemSou.nome} precisa corresponder a uma única pessoa deste grupo para registrar acertos.`
        : 'Escolha seu nome no aplicativo para registrar ou decidir acertos.'}</Meta>
      <Link titulo={eu ? 'Trocar quem é você' : 'Escolher meu nome'} onPress={() => router.push('/quem-sou')} />
      <Meta>A escolha vale só neste aparelho e não é login. Declarações e confirmações são manuais.</Meta>
      <Aviso erro={quemSou.erro} />
    </Bloco>

    {abertos > 0 ? <Aviso mensagem={`Tem ${abertos === 1 ? 'um rolê aberto' : `${abertos} rolês abertos`}: o acerto ainda pode mudar.`} /> : null}
    <Aviso erro={compartilhamento.erro} />
    {mensagem ? <Aviso key={mensagem.id} mensagem={mensagem.texto} /> : null}

    {conta.despesas.length === 0 ? <Apoio>Sem gastos ainda. Quando alguém lançar, a conta aparece aqui.</Apoio> : <>
      {pendentes.length > 0 ? <Bloco>
        <Secao>Declarações e ajustes para conferir</Secao>
        <Meta>Uma declaração ou proposta sozinha não reduz o saldo. Se a conta mudar, confira os valores antes de decidir.</Meta>
        {pendentes.map((o) => <OperacaoPendente key={o.id} grupo={grupo} operacao={o}
          autorId={autorId} bloqueado={salvando} onRegistrar={registrar} />)}
      </Bloco> : null}

      <Bloco gap={space.xs}>
        <Secao>Transferências</Secao>
        {propostas.length > 0 ? <Bloco gap={space.xs}>
          {economia > 0 ? <>
            <Segmentado opcoes={[{ valor: 'atual', rotulo: 'Plano atual' }, { valor: 'auto', rotulo: 'Menos transferências' }] as const}
              valor={otimizado ? 'auto' : 'atual'} onChange={setEstrategia} />
            <Meta>{`De ${plano.transferenciasAtuais.length} para ${plano.transferencias.length} transferências. Economia de ${economia} ${economia === 1 ? 'transferência' : 'transferências'}.`}</Meta>
          </> : null}
          <Meta>Como prefere ver os acertos?</Meta>
          <Botao titulo="Exato — com centavos" compacto variante={modalidade === 'exato' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'exato'} dica="Mostra os valores exatos das dívidas."
            onPress={() => setModalidade('exato')} />
          <Botao titulo="Leve — valores arredondados" compacto variante={modalidade === 'leve' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'leve'} dica="Mostra propostas opcionais, com a dívida exata e as diferenças."
            onPress={() => setModalidade('leve')} />
        </Bloco> : null}
        {propostas.length === 0 ? <Apoio>Nenhum saldo pendente neste grupo.</Apoio> : propostas.map((a) => {
          const declaracaoPendente = temDeclaracaoPendente(pendentes, a.deParticipanteId, a.paraParticipanteId);
          return <Bloco key={`${a.deParticipanteId}/${a.paraParticipanteId}`} gap={space.sm}>
            <Divisoria />
            {modalidade === 'exato' ? <LinhaAcerto acerto={{ de: a.de, para: a.para, valorCentavos: a.valorExatoCentavos }} /> : <LinhaAcertoFlexivel acerto={a} />}
            {autorId === a.deParticipanteId ? <>
              {declaracaoPendente ? <Meta>Já há pagamento aguardando confirmação entre vocês. Confira a declaração antes de registrar outro pagamento.</Meta> : null}
              <PagamentoAcerto transferencia={a} saldos={saldos} autorId={autorId} bloqueado={salvando} onRegistrar={registrar} />
              {podeProporAjuste(saldos, operacoes, a, autorId) ? <PropostaAjuste transferencia={a} saldos={saldos} autorId={autorId}
                bloqueado={salvando} onRegistrar={registrar} /> : null}
            </> : null}
            {autorId === a.paraParticipanteId && declaracaoPendente
              ? <Meta>Confira a declaração acima antes de registrar outro recebimento deste devedor.</Meta> : null}
            {autorId === a.paraParticipanteId && !declaracaoPendente
              ? <PagamentoAcerto transferencia={a} saldos={saldos} autorId={autorId} tipo="recebimento_registrado" bloqueado={salvando} onRegistrar={registrar} /> : null}
          </Bloco>;
        })}
        <Meta>{modalidade === 'leve'
          ? 'Valores arredondados são só sugestões. O valor exato continua valendo; centavos acima ou abaixo não são pagos nem perdoados automaticamente.'
          : 'São sugestões sobre os saldos pendentes. O dinheiro é transferido fora do Racha; declarar não confirma recebimento.'}</Meta>
      </Bloco>

      <HistoricoAcertosGrupo key={`${grupo.id}/${abrirHistorico}`} grupo={grupo} historico={historico} abertaInicial={abrirHistorico} />
      <Bloco gap={space.xs}>
        <Secao>Saldo pendente de cada um</Secao>
        {saldos.map((saldo) => {
          const original = conta.saldos.find((s) => s.participanteId === saldo.participanteId)!;
          const lado = saldo.saldoPendenteCentavos > 0 ? 'a receber' : saldo.saldoPendenteCentavos < 0 ? 'a pagar' : 'sem pendência';
          return <ComandaExpansivel key={saldo.participanteId} discreta titulo={original.nome} valorCentavos={Math.abs(saldo.saldoPendenteCentavos)}
            avatar={<Avatar nome={original.nome} acompanhantes={original.acompanhantes} />}
            resumo={<Meta>{`${lado} · ${estadoFinanceiro(saldos, operacoes, saldo.participanteId)}${original.acompanhantes > 0 ? ` · ${textoAcompanhantes(original.acompanhantes)} nas despesas` : ''}`}</Meta>}>
            <Meta>{`Nas despesas: pagou ${formatarCentavos(original.pagoCentavos)} · consumiu ${formatarCentavos(original.consumoCentavos)}.`}</Meta>
            <Meta>{`Saldo original: ${formatarCentavos(Math.abs(saldo.saldoDespesasCentavos))} ${saldo.saldoDespesasCentavos > 0 ? 'a receber' : saldo.saldoDespesasCentavos < 0 ? 'a pagar' : '(zerado)'}.`}</Meta>
            <Meta>{`Pagamentos efetivados no app: enviou ${formatarCentavos(saldo.pagamentosEnviadosCentavos)} · recebeu ${formatarCentavos(saldo.pagamentosRecebidosCentavos)}.`}</Meta>
            <Meta>{`Perdão aceito: recebeu ${formatarCentavos(saldo.perdaoRecebidoCentavos)} · concedeu ${formatarCentavos(saldo.perdaoConcedidoCentavos)}. Não é dinheiro recebido.`}</Meta>
          </ComandaExpansivel>;
        })}
      </Bloco>
    </>}
  </Tela>;
}

export default function AcertosScreen() {
  const { grupoId, historico } = useLocalSearchParams<{ grupoId: string; historico?: string }>();
  const { grupos, carregando, erro } = useGrupos();
  const quemSou = useQuemSou();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <Acertos key={`${grupo.id}/${quemSou.carregando ? 'carregando' : quemSou.escolhas[grupo.id] ?? 'sem-escolha'}`}
    grupo={grupo} abrirHistorico={historico === '1'} /> : <NaoEncontrado oque="Esta galera" />;
}

const estilos = StyleSheet.create({
  identidade: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grupoNome: { flexShrink: 1, minWidth: 0 },
});
