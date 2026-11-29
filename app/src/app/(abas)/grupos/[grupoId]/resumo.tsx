import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';

import type { ModalidadeAcertoFlexivel } from '@/domain/acerto-flexivel';
import type { DadosEventoAcerto } from '@/domain/modelos-acertos';
import type { Grupo } from '@/domain/modelos';
import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { OperacaoPendente, PropostaAjuste } from '@/components/decisao-acerto';
import { HistoricoAcertosGrupo } from '@/components/historico-acertos';
import { PagamentoAcerto } from '@/components/pagamento-acerto';
import { estadoFinanceiro, painelDeAcertos, planoDeAcertos, podeProporAjuste, ROTULOS_EVENTOS } from '@/features/acertos-apresentacao';
import { historicoDaGalera, textoParaCompartilharAcertoFlexivel } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { textoAcompanhantes } from '@/features/pessoas';
import { euNoGrupo } from '@/features/quem-sou';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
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
  const [mensagem, setMensagem] = useState<string | null>(null);
  const compartilhamento = useAcao();
  const historico = historicoDaGalera(grupo, historicos);
  const { conta, saldos, operacoes, estado } = useMemo(() => painelDeAcertos(grupo, historico), [grupo, historico]);
  const { plano, propostas } = useMemo(() => planoDeAcertos(grupo, historico, modalidade, estrategia), [grupo, historico, modalidade, estrategia]);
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
    if (escopo.current.ativo) setMensagem(ROTULOS_EVENTOS[dados.tipo]);
  }

  return <Tela rodape={conta.despesas.length > 0 ? <Botao titulo="Mandar no grupo"
    carregando={compartilhamento.executando} tituloCarregando="Abrindo…"
    onPress={() => void compartilhamento.executar(() => Share.share({
      message: textoParaCompartilharAcertoFlexivel(grupo.nome, conta, propostas, modalidade)
        + (estrategia === 'auto' ? `\nPlano simplificado: ${plano.transferencias.length} transferências; plano atual: ${plano.transferenciasAtuais.length}.` : ''),
    }))} /> : undefined}>
    <Bloco gap={space.xs}>
      <Folio>QUEM PAGA QUEM</Folio>
      <Editorial>{grupo.nome}</Editorial>
    </Bloco>

    <Recibo>
      <Meta>Gasto total da galera</Meta>
      <DinheiroDestaque centavos={conta.totalCentavos} />
      <Picotado />
      <Meta>{`${rolesComGasto} ${rolesComGasto === 1 ? 'rolê com gasto' : 'rolês com gasto'} · ${conta.despesas.length} ${conta.despesas.length === 1 ? 'gasto' : 'gastos'}`}</Meta>
      {conta.despesas.length > 0 ? <Secao>{estado}</Secao> : null}
    </Recibo>

    <Bloco gap={space.xs}>
      <Meta>{eu && !quemSou.carregando ? `Você é: ${eu.nome} neste grupo.` : 'Escolha quem você representa neste grupo para registrar ou decidir acertos.'}</Meta>
      <Link titulo={eu ? 'Trocar quem é você' : 'Escolher meu nome'} onPress={() => router.push('/quem-sou')} />
      <Meta>A escolha vale só neste aparelho e não é login. Declarações e confirmações são manuais.</Meta>
      <Aviso erro={quemSou.erro} />
    </Bloco>

    {abertos > 0 ? <Aviso mensagem={`Tem ${abertos === 1 ? 'um rolê aberto' : `${abertos} rolês abertos`}: o acerto ainda pode mudar.`} /> : null}
    <Aviso erro={compartilhamento.erro} />
    <Aviso mensagem={mensagem} />

    {conta.despesas.length === 0 ? <Apoio>Sem gastos ainda. Quando alguém lançar, a conta aparece aqui.</Apoio> : <>
      <Bloco gap={space.xs}>
        <Secao>Transferências</Secao>
        {propostas.length > 0 ? <Bloco gap={space.xs}>
          <Segmentado opcoes={[{ valor: 'atual', rotulo: 'Plano atual' }, { valor: 'auto', rotulo: 'Menos transferências' }] as const}
            valor={estrategia} onChange={setEstrategia} />
          {estrategia === 'auto' ? <Meta>{plano.transferencias.length < plano.transferenciasAtuais.length
            ? `De ${plano.transferenciasAtuais.length} para ${plano.transferencias.length} transferências, mantendo todos os centavos.`
            : 'O plano atual já usa a mesma quantidade de transferências que esta sugestão.'}</Meta> : null}
          <Meta>Como prefere ver os acertos?</Meta>
          <Botao titulo="Exato — com centavos" compacto variante={modalidade === 'exato' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'exato'} dica="Mostra os valores exatos das dívidas."
            onPress={() => setModalidade('exato')} />
          <Botao titulo="Leve — valores arredondados" compacto variante={modalidade === 'leve' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'leve'} dica="Mostra propostas opcionais, com a dívida exata e as diferenças."
            onPress={() => setModalidade('leve')} />
        </Bloco> : null}
        {propostas.length === 0 ? <Apoio>Nenhum saldo pendente neste grupo.</Apoio> : propostas.map((a) => <Bloco
          key={`${grupo.id}/${eu?.id ?? 'sem-escolha'}/${a.deParticipanteId}/${a.paraParticipanteId}`} gap={space.sm}>
          <Divisoria />
          {modalidade === 'exato' ? <LinhaAcerto acerto={{ de: a.de, para: a.para, valorCentavos: a.valorExatoCentavos }} /> : <LinhaAcertoFlexivel acerto={a} />}
          {eu?.id === a.deParticipanteId && !quemSou.carregando ? <>
            {operacoes.some((o) => o.estado === 'declarado' && o.deParticipanteId === a.deParticipanteId && o.paraParticipanteId === a.paraParticipanteId)
              ? <Meta>Já há pagamento aguardando confirmação entre vocês. Confira o histórico antes de declarar outro.</Meta> : null}
            <PagamentoAcerto transferencia={a} saldos={saldos} autorId={eu.id} bloqueado={salvando} onRegistrar={registrar} />
            {podeProporAjuste(saldos, operacoes, a, eu.id) ? <PropostaAjuste transferencia={a} saldos={saldos} autorId={eu.id}
              bloqueado={salvando} onRegistrar={registrar} /> : null}
          </> : eu?.id === a.paraParticipanteId ? <Meta>Quando o pagamento for declarado, você poderá confirmar ou recusar o recebimento abaixo.</Meta> : null}
        </Bloco>)}
        <Meta>{modalidade === 'leve'
          ? 'Valores arredondados são só sugestões. O valor exato continua valendo; centavos acima ou abaixo não são pagos nem perdoados automaticamente.'
          : 'São sugestões sobre os saldos pendentes. O dinheiro é transferido fora do Racha; declarar não confirma recebimento.'}</Meta>
      </Bloco>

      {pendentes.length > 0 ? <Bloco>
        <Secao>Declarações e ajustes para conferir</Secao>
        <Meta>Uma declaração ou proposta sozinha não reduz o saldo. Se a conta mudar, confira os valores antes de decidir.</Meta>
        {pendentes.map((o) => <OperacaoPendente key={`${o.id}/${eu?.id ?? 'sem-escolha'}`} grupo={grupo} operacao={o}
          autorId={quemSou.carregando ? undefined : eu?.id} bloqueado={salvando} onRegistrar={registrar} />)}
      </Bloco> : null}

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
            <Meta>{`Pagamentos confirmados: enviou ${formatarCentavos(saldo.pagamentosEnviadosCentavos)} · recebeu ${formatarCentavos(saldo.pagamentosRecebidosCentavos)}.`}</Meta>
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
