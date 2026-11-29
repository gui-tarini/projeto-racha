import { calcularResumoFinanceiro } from './financeiro.ts';
import { obterParticipante } from './grupos.ts';
import type { DadosEventoAcerto, EventoAcerto, HistoricoAcertos, OperacaoAcerto, SaldoPendenteParticipante } from './modelos-acertos.ts';
import type { Grupo, SugestaoTransferencia } from './modelos.ts';
import { normalizarInstante, somarCentavos, validarTexto } from './validacoes.ts';

/** Política desta etapa: somente o residual completo, inferior a um real. */
export const LIMITE_PERDAO_CENTAVOS = 99;

function objeto(valor: unknown): Record<string, unknown> {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError('Registro de acerto inválido.');
  }
  return valor as Record<string, unknown>;
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string') throw new TypeError(`${campo} deve ser texto.`);
  validarTexto(valor, campo);
  return valor;
}

function lerDadosEvento(valor: unknown): DadosEventoAcerto {
  const dado = objeto(valor);
  const base = {
    id: texto(dado.id, 'ID do evento'), operacaoId: texto(dado.operacaoId, 'ID da operação'),
    autorId: texto(dado.autorId, 'Autor'), ocorridoEm: normalizarInstante(texto(dado.ocorridoEm, 'Instante')),
  };
  switch (dado.tipo) {
    case 'pagamento_declarado':
    case 'recebimento_registrado':
    case 'ajuste_proposto': {
      if (typeof dado.valorCentavos !== 'number' || !Number.isSafeInteger(dado.valorCentavos) || dado.valorCentavos <= 0) {
        throw new RangeError('O valor deve ser um inteiro seguro positivo em centavos.');
      }
      const valores = {
        deParticipanteId: texto(dado.deParticipanteId, 'Origem'),
        paraParticipanteId: texto(dado.paraParticipanteId, 'Destino'), valorCentavos: dado.valorCentavos,
      };
      return dado.tipo === 'ajuste_proposto'
        ? Object.freeze({ ...base, ...valores, tipo: dado.tipo, motivo: texto(dado.motivo, 'Motivo do ajuste') })
        : Object.freeze({ ...base, ...valores, tipo: dado.tipo });
    }
    case 'pagamento_confirmado':
    case 'pagamento_recusado':
    case 'pagamento_cancelado':
    case 'ajuste_aceito':
    case 'ajuste_recusado':
      if ('valorCentavos' in dado || 'deParticipanteId' in dado || 'paraParticipanteId' in dado || 'motivo' in dado) {
        throw new Error('Uma decisão não pode substituir os dados da operação original.');
      }
      return Object.freeze({ ...base, tipo: dado.tipo });
    default:
      throw new Error('Tipo de evento de acerto desconhecido.');
  }
}

function centavosSeguros(valor: bigint): number {
  const convertido = Number(valor);
  if (!Number.isSafeInteger(convertido)) throw new RangeError('Saldo pendente fora dos inteiros seguros.');
  return convertido;
}

function projetarSaldos(grupo: Grupo, efetivas: readonly OperacaoAcerto[]): readonly SaldoPendenteParticipante[] {
  const totais = new Map(calcularResumoFinanceiro(grupo).map((item) => [item.participanteId, {
    participanteId: item.participanteId, saldoDespesasCentavos: item.saldoCentavos,
    pagamentosEnviadosCentavos: 0, pagamentosRecebidosCentavos: 0,
    perdaoRecebidoCentavos: 0, perdaoConcedidoCentavos: 0,
  }]));
  for (const operacao of efetivas) {
    const origem = totais.get(operacao.deParticipanteId)!;
    const destino = totais.get(operacao.paraParticipanteId)!;
    if (operacao.tipo === 'pagamento') {
      origem.pagamentosEnviadosCentavos = somarCentavos(origem.pagamentosEnviadosCentavos, operacao.valorCentavos);
      destino.pagamentosRecebidosCentavos = somarCentavos(destino.pagamentosRecebidosCentavos, operacao.valorCentavos);
    } else {
      origem.perdaoRecebidoCentavos = somarCentavos(origem.perdaoRecebidoCentavos, operacao.valorCentavos);
      destino.perdaoConcedidoCentavos = somarCentavos(destino.perdaoConcedidoCentavos, operacao.valorCentavos);
    }
  }
  const resumo = [...totais.values()].map((item) => Object.freeze({
    ...item,
    saldoPendenteCentavos: centavosSeguros(BigInt(item.saldoDespesasCentavos)
      + BigInt(item.pagamentosEnviadosCentavos) - BigInt(item.pagamentosRecebidosCentavos)
      + BigInt(item.perdaoRecebidoCentavos) - BigInt(item.perdaoConcedidoCentavos)),
  }));
  if (resumo.reduce((soma, item) => soma + BigInt(item.saldoPendenteCentavos), 0n) !== 0n) {
    throw new Error('Os saldos pendentes não foram conservados.');
  }
  return Object.freeze(resumo);
}

/** Mesmo limite usado no registro: não é uma dívida bilateral por despesa. */
export function saldoTransferivelEntre(
  saldos: readonly SaldoPendenteParticipante[], deParticipanteId: string, paraParticipanteId: string,
): number {
  if (deParticipanteId === paraParticipanteId) throw new Error('Origem e destino devem ser distintos.');
  const origem = saldos.find((item) => item.participanteId === deParticipanteId);
  const destino = saldos.find((item) => item.participanteId === paraParticipanteId);
  if (!origem || !destino) throw new Error('Participante não encontrado nos saldos do grupo.');
  if (!Number.isSafeInteger(origem.saldoPendenteCentavos) || !Number.isSafeInteger(destino.saldoPendenteCentavos)) {
    throw new RangeError('Saldo pendente inválido.');
  }
  return Math.max(0, Math.min(-origem.saldoPendenteCentavos, destino.saldoPendenteCentavos));
}

function validarLimite(grupo: Grupo, operacao: OperacaoAcerto, efetivas: readonly OperacaoAcerto[]): void {
  const transferivel = saldoTransferivelEntre(projetarSaldos(grupo, efetivas), operacao.deParticipanteId, operacao.paraParticipanteId);
  if (operacao.valorCentavos > transferivel) throw new RangeError('O valor supera o saldo transferível disponível.');
  if (operacao.tipo === 'ajuste'
    && (operacao.valorCentavos !== transferivel || transferivel > LIMITE_PERDAO_CENTAVOS)) {
    throw new RangeError('O ajuste deve perdoar o residual completo de no máximo 99 centavos.');
  }
}

/** Confere a operação aberta pelo par, independentemente do valor declarado. */
export function temDeclaracaoPendente(operacoes: Iterable<OperacaoAcerto>, de: string, para: string): boolean {
  for (const operacao of operacoes) {
    if (operacao.estado === 'declarado' && operacao.deParticipanteId === de && operacao.paraParticipanteId === para) return true;
  }
  return false;
}

/** Atualiza somente estruturas locais da reconstrução, nunca os objetos recebidos. */
function aplicarEvento(
  grupo: Grupo, evento: EventoAcerto, operacoes: Map<string, OperacaoAcerto>, efetivas: OperacaoAcerto[],
): void {
  obterParticipante(grupo, evento.autorId);
  if (evento.tipo === 'pagamento_declarado' || evento.tipo === 'recebimento_registrado' || evento.tipo === 'ajuste_proposto') {
    if (operacoes.has(evento.operacaoId)) throw new Error('ID de operação duplicado.');
    obterParticipante(grupo, evento.deParticipanteId);
    obterParticipante(grupo, evento.paraParticipanteId);
    if (evento.deParticipanteId === evento.paraParticipanteId) throw new Error('Origem e destino devem ser distintos.');
    const direto = evento.tipo === 'recebimento_registrado';
    if (direto) {
      if (evento.autorId !== evento.paraParticipanteId) throw new Error('Somente o credor pode registrar o recebimento.');
      if (temDeclaracaoPendente(operacoes.values(), evento.deParticipanteId, evento.paraParticipanteId)) {
        throw new Error('Confirme ou recuse a declaração existente antes de registrar outro recebimento deste devedor.');
      }
    } else if (evento.autorId !== evento.deParticipanteId) throw new Error('Somente o devedor pode declarar ou propor esta operação.');
    const base = {
      id: evento.operacaoId, grupoId: evento.grupoId, deParticipanteId: evento.deParticipanteId,
      paraParticipanteId: evento.paraParticipanteId, valorCentavos: evento.valorCentavos,
      criadaEm: evento.ocorridoEm, atualizadaEm: evento.ocorridoEm,
    };
    const operacao: OperacaoAcerto = evento.tipo === 'ajuste_proposto'
      ? Object.freeze({ ...base, tipo: 'ajuste', estado: 'proposto', motivo: evento.motivo })
      : Object.freeze({ ...base, tipo: 'pagamento', estado: direto ? 'confirmado' : 'declarado' });
    validarLimite(grupo, operacao, efetivas);
    operacoes.set(operacao.id, operacao);
    if (direto) efetivas.push(operacao);
    return;
  }
  const anterior = operacoes.get(evento.operacaoId);
  if (!anterior) throw new Error('Operação de acerto não encontrada.');
  let atualizada: OperacaoAcerto;
  if (anterior.tipo === 'pagamento') {
    if (anterior.estado !== 'declarado') throw new Error('O pagamento já possui uma decisão final.');
    if (evento.tipo !== 'pagamento_confirmado' && evento.tipo !== 'pagamento_recusado' && evento.tipo !== 'pagamento_cancelado') {
      throw new Error('Decisão incompatível com pagamento.');
    }
    const autorizado = evento.tipo === 'pagamento_cancelado' ? anterior.deParticipanteId : anterior.paraParticipanteId;
    if (evento.autorId !== autorizado) throw new Error('Autor não autorizado para decidir este pagamento.');
    const estado = evento.tipo === 'pagamento_confirmado' ? 'confirmado'
      : evento.tipo === 'pagamento_recusado' ? 'recusado' : 'cancelado';
    atualizada = Object.freeze({ ...anterior, estado, atualizadaEm: evento.ocorridoEm });
  } else {
    if (anterior.estado !== 'proposto') throw new Error('O ajuste já possui uma decisão final.');
    if (evento.tipo !== 'ajuste_aceito' && evento.tipo !== 'ajuste_recusado') throw new Error('Decisão incompatível com ajuste.');
    if (evento.autorId !== anterior.paraParticipanteId) throw new Error('Somente o credor pode decidir o perdão.');
    atualizada = Object.freeze({ ...anterior, estado: evento.tipo === 'ajuste_aceito' ? 'aceito' : 'recusado', atualizadaEm: evento.ocorridoEm });
  }
  if (atualizada.estado === 'confirmado' || atualizada.estado === 'aceito') {
    validarLimite(grupo, atualizada, efetivas);
    efetivas.push(atualizada);
  }
  operacoes.set(atualizada.id, atualizada);
}

function validarPrefixo(grupo: Grupo, valor: unknown, minimo: number): readonly string[] {
  if (!Array.isArray(valor) || valor.length < minimo || valor.length > grupo.despesas.length) {
    throw new Error('Prefixo de despesas inválido ou retroativo.');
  }
  const ids: string[] = [];
  for (let indice = 0; indice < valor.length; indice++) {
    const id = texto(valor[indice], 'ID de despesa considerada');
    if (id !== grupo.despesas[indice].id) throw new Error('O histórico de despesas foi removido ou reordenado.');
    ids.push(id);
  }
  return Object.freeze(ids);
}

function validarData(grupo: Grupo, instante: string, anterior: string): void {
  if (instante < anterior || grupo.despesas.some((despesa) => instante < normalizarInstante(despesa.ocorridaEm))) {
    throw new RangeError('O evento não pode anteceder eventos ou despesas consideradas.');
  }
}

function analisarHistorico(grupo: Grupo, historico: unknown) {
  const dado = objeto(historico);
  validarTexto(grupo.id, 'ID do grupo');
  if (dado.grupoId !== grupo.id) throw new Error('Não é permitido misturar acertos de grupos.');
  if (!Array.isArray(dado.eventos) || !Number.isSafeInteger(dado.versao)
    || dado.versao !== dado.eventos.length) throw new Error('Versão ou lista de eventos inválida.');
  calcularResumoFinanceiro(grupo);
  const eventos: EventoAcerto[] = [];
  const operacoes = new Map<string, OperacaoAcerto>();
  const efetivas: OperacaoAcerto[] = [];
  const ids = new Set<string>();
  let instanteAnterior = '';
  let quantidadeDespesas = 0;
  for (const valor of dado.eventos) {
    const bruto = objeto(valor);
    const dados = lerDadosEvento(bruto);
    if (ids.has(dados.id)) throw new Error('ID de evento duplicado.');
    if (bruto.grupoId !== grupo.id || bruto.versao !== eventos.length + 1) throw new Error('Grupo ou sequência de evento inválidos.');
    const despesasIds = validarPrefixo(grupo, bruto.despesasIds, quantidadeDespesas);
    const recorte = { ...grupo, despesas: grupo.despesas.slice(0, despesasIds.length) };
    validarData(recorte, dados.ocorridoEm, instanteAnterior);
    const evento = Object.freeze({ ...dados, grupoId: grupo.id, versao: eventos.length + 1, despesasIds });
    aplicarEvento(recorte, evento, operacoes, efetivas);
    eventos.push(evento);
    ids.add(evento.id);
    instanteAnterior = evento.ocorridoEm;
    quantidadeDespesas = despesasIds.length;
  }
  return { eventos, operacoes, efetivas };
}

export function criarHistoricoAcertos(grupoId: string): HistoricoAcertos {
  validarTexto(grupoId, 'ID do grupo');
  return Object.freeze({ grupoId, versao: 0, eventos: Object.freeze([]) });
}

/** Reconstrói dados externos pela mesma validação usada no registro de eventos. */
export function restaurarHistoricoAcertos(grupo: Grupo, valor: unknown): HistoricoAcertos {
  const { eventos, efetivas } = analisarHistorico(grupo, valor);
  projetarSaldos(grupo, efetivas);
  return Object.freeze({ grupoId: grupo.id, versao: eventos.length, eventos: Object.freeze(eventos) });
}

/** Acrescenta uma declaração/decisão manual, sem sobrescrever eventos ou despesas. */
export function registrarEventoAcerto(
  grupo: Grupo, historico: HistoricoAcertos, dados: DadosEventoAcerto, versaoEsperada: number,
): HistoricoAcertos {
  const analise = analisarHistorico(grupo, historico);
  if (!Number.isSafeInteger(versaoEsperada) || versaoEsperada !== historico.versao) {
    throw new Error('Versão de acertos desatualizada. Recarregue antes de registrar.');
  }
  const valores = lerDadosEvento(dados);
  if (analise.eventos.some((evento) => evento.id === valores.id)) throw new Error('ID de evento duplicado.');
  validarData(grupo, valores.ocorridoEm, analise.eventos.at(-1)?.ocorridoEm ?? '');
  const versao = somarCentavos(historico.versao, 1);
  const evento: EventoAcerto = Object.freeze({
    ...valores, grupoId: grupo.id, versao, despesasIds: Object.freeze(grupo.despesas.map((despesa) => despesa.id)),
  });
  aplicarEvento(grupo, evento, analise.operacoes, analise.efetivas);
  return Object.freeze({ grupoId: grupo.id, versao, eventos: Object.freeze([...analise.eventos, evento]) });
}

/** Projeção consultável; dinheiro confirmado e perdão aceito permanecem distintos. */
export function consultarOperacoesAcerto(grupo: Grupo, historico: HistoricoAcertos): readonly OperacaoAcerto[] {
  return Object.freeze([...analisarHistorico(grupo, historico).operacoes.values()]);
}

/** Recalcula despesas e aplica cada efeito válido uma única vez, sem gravar saldo. */
export function calcularSaldosPendentes(grupo: Grupo, historico: HistoricoAcertos): readonly SaldoPendenteParticipante[] {
  return projetarSaldos(grupo, analisarHistorico(grupo, historico).efetivas);
}

/** Mesma ordem determinística de cadastro dos acertos atuais; sem otimização global. */
export function sugerirAcertosPendentes(grupo: Grupo, historico: HistoricoAcertos): readonly SugestaoTransferencia[] {
  const resumo = calcularSaldosPendentes(grupo, historico);
  const devedores = resumo.filter((item) => item.saldoPendenteCentavos < 0)
    .map((item) => ({ id: item.participanteId, restante: -item.saldoPendenteCentavos }));
  const credores = resumo.filter((item) => item.saldoPendenteCentavos > 0)
    .map((item) => ({ id: item.participanteId, restante: item.saldoPendenteCentavos }));
  const sugestoes: SugestaoTransferencia[] = [];
  let devedor = 0;
  let credor = 0;
  while (devedor < devedores.length && credor < credores.length) {
    const origem = devedores[devedor];
    const destino = credores[credor];
    const valorCentavos = Math.min(origem.restante, destino.restante);
    sugestoes.push(Object.freeze({ grupoId: grupo.id, deParticipanteId: origem.id, paraParticipanteId: destino.id, valorCentavos }));
    origem.restante -= valorCentavos;
    destino.restante -= valorCentavos;
    if (origem.restante === 0) devedor++;
    if (destino.restante === 0) credor++;
  }
  return Object.freeze(sugestoes);
}
