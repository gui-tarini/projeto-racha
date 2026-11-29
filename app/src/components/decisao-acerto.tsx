import { useState } from 'react';

import { saldoTransferivelEntre } from '@/domain/acertos';
import type { DadosEventoAcerto, OperacaoAcerto, SaldoPendenteParticipante } from '@/domain/modelos-acertos';
import type { Grupo } from '@/domain/modelos';
import { acoesDaOperacao, formatarDataHora, type TipoDecisao, type TransferenciaDisponivel } from '@/features/acertos-apresentacao';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { useRevisaoAcerto } from '@/features/use-revisao-acerto';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { LinhaValor, Recibo } from '@/ui/recibo';
import { Bloco } from '@/ui/tela';
import { Apoio, Meta } from '@/ui/texto';

const DECISOES: Record<TipoDecisao, { acao: string; confirmar: string; explicacao: string }> = {
  pagamento_confirmado: { acao: 'Já recebi', confirmar: 'Confirmar recebimento', explicacao: 'Você declara manualmente que recebeu esse valor. O Racha não verifica banco, Pix ou comprovantes.' },
  pagamento_recusado: { acao: 'Recusar declaração', confirmar: 'Confirmar recusa', explicacao: 'A declaração ficará recusada no histórico. O saldo não será reduzido.' },
  pagamento_cancelado: { acao: 'Cancelar declaração', confirmar: 'Confirmar cancelamento', explicacao: 'A declaração ficará cancelada no histórico. O saldo não será reduzido.' },
  ajuste_aceito: { acao: 'Aceitar perdão', confirmar: 'Confirmar perdão', explicacao: 'Você abre mão deste crédito. É dívida perdoada, não dinheiro recebido.' },
  ajuste_recusado: { acao: 'Recusar perdão', confirmar: 'Confirmar recusa', explicacao: 'A proposta ficará recusada no histórico. A diferença continua pendente.' },
};

export function OperacaoPendente({ grupo, operacao, autorId, bloqueado, onRegistrar }: {
  grupo: Grupo; operacao: OperacaoAcerto; autorId?: string; bloqueado: boolean;
  onRegistrar: (dados: DadosEventoAcerto) => Promise<unknown>;
}) {
  const [revisao, setRevisao] = useState<{ tipo: TipoDecisao; id: string } | null>(null);
  const acao = useAcao();
  const tentativa = useRevisaoAcerto();
  const acoes = acoesDaOperacao(operacao, autorId);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)?.nome ?? '—';
  const ocupado = bloqueado || acao.executando;
  const revisaoPermitida = revisao && acoes.includes(revisao.tipo);

  function fechar(id: string) {
    tentativa.fechar(id);
    setRevisao(null);
  }

  function salvar() {
    if (!revisao || !autorId) return;
    const ativa = tentativa.consultar(revisao.id);
    if (!ativa) return;
    void acao.executar(async () => {
      if (!acoes.includes(revisao.tipo)) throw new Error('Esta ação não está disponível para o participante escolhido.');
      await onRegistrar({ id: revisao.id, operacaoId: operacao.id, tipo: revisao.tipo, autorId,
        ocorridoEm: ativa.ocorridoEm ??= new Date().toISOString() });
      fechar(revisao.id);
    });
  }

  return <Recibo>
    <LinhaValor rotulo={`${nome(operacao.deParticipanteId)} → ${nome(operacao.paraParticipanteId)}`} centavos={operacao.valorCentavos}
      detalhe={operacao.tipo === 'pagamento' ? 'Aguardando confirmação do recebimento' : 'Perdão proposto — aguardando aceite'} />
    <Meta>{formatarDataHora(operacao.criadaEm)}</Meta>
    {operacao.tipo === 'ajuste' ? <Meta>{operacao.motivo}</Meta> : null}
    {revisaoPermitida ? <Bloco>
      <Apoio>{`${nome(autorId!)}: ${DECISOES[revisao.tipo].confirmar.toLowerCase()} de ${formatarCentavos(operacao.valorCentavos)}?`}</Apoio>
      <Meta>{DECISOES[revisao.tipo].explicacao}</Meta>
      <Meta>Esta decisão fica no histórico e não tem desfazer nesta versão.</Meta>
      <Botao titulo={DECISOES[revisao.tipo].confirmar} compacto carregando={acao.executando} desabilitado={bloqueado} onPress={salvar} />
      <Link titulo="Voltar sem decidir" desabilitado={ocupado} onPress={() => fechar(revisao.id)} />
    </Bloco> : acoes.length > 0 ? <Bloco>
      {acoes.map((tipo) => <Botao key={tipo} titulo={DECISOES[tipo].acao} compacto variante="secundario" desabilitado={ocupado}
        dica={`${nome(operacao.deParticipanteId)} para ${nome(operacao.paraParticipanteId)}, ${formatarCentavos(operacao.valorCentavos)}. Abre uma revisão antes de registrar.`}
        onPress={() => {
          const id = tentativa.abrir();
          if (id) setRevisao({ tipo, id });
        }} />)}
    </Bloco> : <Meta>{`Somente ${nome(operacao.paraParticipanteId)} pode ${operacao.tipo === 'pagamento' ? 'confirmar ou recusar o recebimento' : 'aceitar ou recusar o perdão'}.`}</Meta>}
    <Aviso erro={acao.erro} />
  </Recibo>;
}

export function PropostaAjuste({ transferencia, saldos, autorId, bloqueado, onRegistrar }: {
  transferencia: TransferenciaDisponivel; saldos: readonly SaldoPendenteParticipante[]; autorId: string;
  bloqueado: boolean; onRegistrar: (dados: DadosEventoAcerto) => Promise<unknown>;
}) {
  const [revisao, setRevisao] = useState<{ id: string; operacaoId: string; valorCentavos: number } | null>(null);
  const acao = useAcao();
  const tentativa = useRevisaoAcerto();
  const valor = saldoTransferivelEntre(saldos, transferencia.deParticipanteId, transferencia.paraParticipanteId);
  const origem = saldos.find((s) => s.participanteId === transferencia.deParticipanteId)!;
  const ocupado = bloqueado || acao.executando;

  function fechar(id: string) {
    tentativa.fechar(id);
    setRevisao(null);
  }

  function salvar() {
    if (!revisao || revisao.valorCentavos !== valor) return;
    const ativa = tentativa.consultar(revisao.id);
    if (!ativa) return;
    void acao.executar(async () => {
      await onRegistrar({
        ...revisao, tipo: 'ajuste_proposto', autorId, ocorridoEm: ativa.ocorridoEm ??= new Date().toISOString(),
        deParticipanteId: transferencia.deParticipanteId, paraParticipanteId: transferencia.paraParticipanteId,
        motivo: 'Perdão da diferença final proposto no aplicativo.',
      });
      fechar(revisao.id);
    });
  }

  if (revisao?.valorCentavos !== valor) return <Botao titulo={`Propor perdão de ${formatarCentavos(valor)}`} compacto variante="secundario" desabilitado={ocupado}
    dica={`Pede aceite de ${transferencia.para}; a proposta sozinha não reduz a dívida`}
    onPress={() => {
      const id = tentativa.abrir(valor);
      if (id) setRevisao({ id, operacaoId: criarId(), valorCentavos: valor });
    }} />;
  return <Recibo>
    <Apoio>{`Propor que ${transferencia.para} deixe de cobrar ${formatarCentavos(valor)}?`}</Apoio>
    <Meta>{`Saldo original nas despesas: ${formatarCentavos(Math.abs(origem.saldoDespesasCentavos))}. Pagamentos enviados confirmados: ${formatarCentavos(origem.pagamentosEnviadosCentavos)}.`}</Meta>
    <Meta>Não é transferência de dinheiro. A diferença só sai da conta após aceite explícito do credor.</Meta>
    <Botao titulo="Confirmar proposta de perdão" compacto desabilitado={bloqueado} carregando={acao.executando} onPress={salvar} />
    <Link titulo="Voltar sem propor" desabilitado={ocupado} onPress={() => fechar(revisao.id)} />
    <Aviso erro={acao.erro} />
  </Recibo>;
}
