import { useState } from 'react';

import { saldoTransferivelEntre } from '@/domain/acertos';
import type { DadosEventoAcerto, SaldoPendenteParticipante } from '@/domain/modelos-acertos';
import { valorDoPagamento, valorInicialPagamento, type TipoRegistroPagamento, type TransferenciaDisponivel } from '@/features/acertos-apresentacao';
import { criarId } from '@/features/identificadores';
import { digitarValor, type Tecla } from '@/features/teclado-valor';
import { useAcao } from '@/features/use-acao';
import { useRevisaoAcerto } from '@/features/use-revisao-acerto';
import { formatarCentavos, reaisParaCentavos } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Campo, TecladoValor } from '@/ui/entrada';
import { Recibo } from '@/ui/recibo';
import { Bloco } from '@/ui/tela';
import { Apoio, Corpo, Meta } from '@/ui/texto';

type Rascunho = { id: string; operacaoId: string; texto: string; conferido: number | null };

/** Duas etapas locais: editar o valor e conferir a declaração antes de gravar. */
export function PagamentoAcerto({ transferencia, saldos, autorId, tipo = 'pagamento_declarado', bloqueado, onRegistrar }: {
  transferencia: TransferenciaDisponivel; saldos: readonly SaldoPendenteParticipante[]; autorId: string;
  tipo?: TipoRegistroPagamento;
  bloqueado: boolean; onRegistrar: (dados: DadosEventoAcerto) => Promise<unknown>;
}) {
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const acao = useAcao();
  const revisao = useRevisaoAcerto();
  const ocupado = bloqueado || acao.executando;
  const direto = tipo === 'recebimento_registrado';
  const valorExato = formatarCentavos(transferencia.valorExatoCentavos);
  const limite = saldoTransferivelEntre(saldos, transferencia.deParticipanteId, transferencia.paraParticipanteId);
  const origem = saldos.find((s) => s.participanteId === transferencia.deParticipanteId)!;
  const saldoAnterior = Math.abs(saldos.find((s) => s.participanteId === autorId)!.saldoPendenteCentavos);

  function digitar(tecla: Tecla) {
    setErro(null);
    setRascunho((atual) => {
      if (!atual || atual.conferido !== null) return atual;
      const centavos = digitarValor(reaisParaCentavos(atual.texto), tecla, Number.MAX_SAFE_INTEGER);
      return { ...atual, texto: formatarCentavos(centavos).replace(/[^\d,]/g, '') };
    });
  }

  function revisar() {
    if (!rascunho) return;
    try {
      const conferido = valorDoPagamento(saldos, transferencia, autorId, rascunho.texto, tipo);
      setErro(null);
      setRascunho({ ...rascunho, conferido });
    } catch (falha) { setErro(falha instanceof Error ? falha.message : 'Confira o valor informado.'); }
  }

  function fechar(id: string) {
    revisao.fechar(id);
    setRascunho(null);
  }

  function salvar() {
    if (!rascunho || rascunho.conferido === null) return;
    const tentativa = revisao.consultar(rascunho.id);
    if (!tentativa) return;
    void acao.executar(async () => {
      const valorCentavos = valorDoPagamento(saldos, transferencia, autorId, rascunho.texto, tipo);
      await onRegistrar({
        id: rascunho.id, operacaoId: rascunho.operacaoId, tipo, autorId,
        deParticipanteId: transferencia.deParticipanteId, paraParticipanteId: transferencia.paraParticipanteId,
        valorCentavos, ocorridoEm: tentativa.ocorridoEm ??= new Date().toISOString(),
      });
      fechar(rascunho.id);
    });
  }

  if (!rascunho) return <Botao titulo={direto ? 'Já recebi' : 'Já paguei'} compacto variante="secundario" desabilitado={ocupado}
    dica={direto ? `Abre o registro de recebimento de ${transferencia.de}` : `Informa um pagamento para ${transferencia.para} que ainda precisará de confirmação manual`}
    onPress={() => {
      const id = revisao.abrir();
      if (!id) return;
      setErro(null);
      const texto = direto ? '0,00' : valorInicialPagamento(transferencia);
      setRascunho({ id, operacaoId: criarId(), texto, conferido: null });
    }} />;

  return <Recibo>
    <Corpo>{direto ? `Recebimento de ${transferencia.de}` : `Pagamento para ${transferencia.para}`}</Corpo>
    <Meta>{`Valor exato desta sugestão: ${valorExato}.`}</Meta>
    <Meta>{`Saldo original nas despesas de ${transferencia.de}: ${formatarCentavos(Math.abs(origem.saldoDespesasCentavos))} ${origem.saldoDespesasCentavos > 0 ? 'a receber' : origem.saldoDespesasCentavos < 0 ? 'a pagar' : '(zerado)'}.`}</Meta>
    <Meta>{`Seu saldo pendente no grupo: ${formatarCentavos(saldoAnterior)} ${direto ? 'a receber' : 'a pagar'}. Limite entre vocês: ${formatarCentavos(limite)}.`}</Meta>
    {rascunho.conferido === null ? <Bloco>
      {!direto && transferencia.excedenteSugeridoCentavos > 0 ? <Meta>A sugestão Leve passa do valor exato. Para registrar, começamos pelo exato. O excedente opcional não vira crédito.</Meta> : null}
      {direto ? <>
        <Meta>Valor recebido</Meta>
        <DinheiroDestaque centavos={reaisParaCentavos(rascunho.texto)} />
        <TecladoValor onTecla={digitar} desabilitado={ocupado} />
        <Aviso erro={erro} />
      </> : <Campo rotulo="Valor pago (R$)" keyboardType="decimal-pad" inputMode="decimal" value={rascunho.texto}
        editable={!ocupado} erro={erro} maxLength={20}
        onChangeText={(texto) => { setErro(null); setRascunho({ ...rascunho, texto, conferido: null }); }} />}
      {direto ? <Link titulo={`Usar valor exato de ${valorExato}`} desabilitado={ocupado}
        dica="Preenche o campo com o valor exato da transferência"
        onPress={() => {
          setErro(null);
          setRascunho({ ...rascunho, texto: valorExato.replace(/[^\d,]/g, '') });
        }} /> : null}
      <Botao titulo={direto ? 'Revisar recebimento' : 'Revisar pagamento'} compacto manterTeclado desabilitado={ocupado} onPress={revisar} />
    </Bloco> : <Bloco>
      <Apoio>{direto
        ? `${transferencia.para} informa que recebeu ${formatarCentavos(rascunho.conferido)} de ${transferencia.de}. Confere?`
        : `${transferencia.de} informa que pagou ${formatarCentavos(rascunho.conferido)} para ${transferencia.para}. Confere?`}</Apoio>
      {rascunho.conferido <= limite
        ? <Meta>{`Seu saldo passará de ${formatarCentavos(saldoAnterior)} para ${formatarCentavos(saldoAnterior - rascunho.conferido)} após a confirmação do recebimento.`}</Meta>
        : <Aviso erro="O saldo disponível mudou. Edite o valor para continuar." />}
      <Meta>{direto
        ? 'Este é um registro manual feito neste aparelho. Ao confirmar, o saldo é atualizado. O Racha não verifica banco, Pix ou comprovantes. Confira se este recebimento já consta no histórico.'
        : 'Registrar não movimenta dinheiro. O saldo só muda depois que o recebedor confirmar manualmente.'}</Meta>
      <Botao titulo={direto ? 'Registrar recebimento manual' : 'Confirmar declaração'} compacto carregando={acao.executando}
        desabilitado={bloqueado || rascunho.conferido > limite} onPress={salvar} />
      <Link titulo="Editar valor" desabilitado={ocupado} onPress={() => setRascunho({ ...rascunho, conferido: null })} />
    </Bloco>}
    <Link titulo="Voltar sem registrar" desabilitado={ocupado} onPress={() => fechar(rascunho.id)} />
    <Aviso erro={acao.erro} />
  </Recibo>;
}
