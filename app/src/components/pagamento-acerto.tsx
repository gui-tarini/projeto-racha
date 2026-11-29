import { useState } from 'react';

import { saldoTransferivelEntre } from '@/domain/acertos';
import type { DadosEventoAcerto, SaldoPendenteParticipante } from '@/domain/modelos-acertos';
import { valorDoPagamento, valorInicialPagamento, type TransferenciaDisponivel } from '@/features/acertos-apresentacao';
import { criarId } from '@/features/identificadores';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { Campo } from '@/ui/entrada';
import { Recibo } from '@/ui/recibo';
import { Bloco } from '@/ui/tela';
import { Apoio, Corpo, Meta } from '@/ui/texto';

type Rascunho = { id: string; operacaoId: string; texto: string; conferido: number | null };

/** Duas etapas locais: editar o valor e conferir a declaração antes de gravar. */
export function PagamentoAcerto({ transferencia, saldos, autorId, bloqueado, onRegistrar }: {
  transferencia: TransferenciaDisponivel; saldos: readonly SaldoPendenteParticipante[]; autorId: string;
  bloqueado: boolean; onRegistrar: (dados: DadosEventoAcerto) => Promise<unknown>;
}) {
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const acao = useAcao();
  const ocupado = bloqueado || acao.executando;
  const limite = saldoTransferivelEntre(saldos, transferencia.deParticipanteId, transferencia.paraParticipanteId);
  const origem = saldos.find((s) => s.participanteId === transferencia.deParticipanteId)!;

  function revisar() {
    if (!rascunho) return;
    try {
      const conferido = valorDoPagamento(saldos, transferencia, autorId, rascunho.texto);
      setErro(null);
      setRascunho({ ...rascunho, conferido });
    } catch (falha) { setErro(falha instanceof Error ? falha.message : 'Confira o valor informado.'); }
  }

  function salvar() {
    if (!rascunho || rascunho.conferido === null) return;
    void acao.executar(async () => {
      const valorCentavos = valorDoPagamento(saldos, transferencia, autorId, rascunho.texto);
      await onRegistrar({
        id: rascunho.id, operacaoId: rascunho.operacaoId, tipo: 'pagamento_declarado', autorId,
        deParticipanteId: transferencia.deParticipanteId, paraParticipanteId: transferencia.paraParticipanteId,
        valorCentavos, ocorridoEm: new Date().toISOString(),
      });
      setRascunho(null);
    });
  }

  if (!rascunho) return <Botao titulo="Já paguei" compacto variante="secundario" desabilitado={ocupado}
    dica={`Informa um pagamento para ${transferencia.para}; ainda precisará de confirmação manual`}
    onPress={() => {
      setErro(null);
      setRascunho({ id: criarId(), operacaoId: criarId(), texto: valorInicialPagamento(transferencia), conferido: null });
    }} />;

  return <Recibo>
    <Corpo>{`Pagamento para ${transferencia.para}`}</Corpo>
    <Meta>{`Valor exato desta sugestão: ${formatarCentavos(transferencia.valorExatoCentavos)}.`}</Meta>
    <Meta>{`Saldo original nas despesas de ${transferencia.de}: ${formatarCentavos(Math.abs(origem.saldoDespesasCentavos))} ${origem.saldoDespesasCentavos > 0 ? 'a receber' : origem.saldoDespesasCentavos < 0 ? 'a pagar' : '(zerado)'}.`}</Meta>
    <Meta>{`Saldo pendente no grupo: ${formatarCentavos(Math.abs(origem.saldoPendenteCentavos))}. Limite entre vocês: ${formatarCentavos(limite)}.`}</Meta>
    {rascunho.conferido === null ? <Bloco>
      {transferencia.excedenteSugeridoCentavos > 0 ? <Meta>A sugestão Leve passa do valor exato. Para registrar, começamos pelo exato; o excedente opcional não vira crédito.</Meta> : null}
      <Campo rotulo="Valor pago (R$)" keyboardType="decimal-pad" inputMode="decimal" value={rascunho.texto}
        editable={!ocupado} erro={erro} maxLength={20}
        onChangeText={(texto) => { setErro(null); setRascunho({ ...rascunho, texto, conferido: null }); }} />
      <Botao titulo="Revisar pagamento" compacto desabilitado={ocupado} onPress={revisar} />
    </Bloco> : <Bloco>
      <Apoio>{`${transferencia.de} informa que pagou ${formatarCentavos(rascunho.conferido)} para ${transferencia.para}. Confere?`}</Apoio>
      <Meta>Registrar não movimenta dinheiro. O saldo só muda depois que o recebedor confirmar manualmente.</Meta>
      <Botao titulo="Confirmar declaração" compacto carregando={acao.executando} desabilitado={bloqueado} onPress={salvar} />
      <Link titulo="Editar valor" desabilitado={ocupado} onPress={() => setRascunho({ ...rascunho, conferido: null })} />
    </Bloco>}
    <Link titulo="Voltar sem registrar" desabilitado={ocupado} onPress={() => setRascunho(null)} />
    <Aviso erro={acao.erro} />
  </Recibo>;
}
