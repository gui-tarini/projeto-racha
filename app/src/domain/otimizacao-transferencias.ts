import { sugerirPagamentosFlexiveis } from './acerto-flexivel.ts';
import type { ModalidadeAcertoFlexivel, SugestaoPagamentoFlexivel } from './acerto-flexivel.ts';
import { calcularSaldosPendentes } from './acertos.ts';
import type { HistoricoAcertos } from './modelos-acertos.ts';
import type { Grupo, SugestaoTransferencia } from './modelos.ts';
import { validarTexto } from './validacoes.ts';

/** Limite fixo: 65536 estados, 524288 transições e 640 KiB de tabelas. */
export const LIMITE_PARTICIPANTES_EXATOS = 16;

export type EstrategiaOtimizacao = 'auto' | 'atual' | 'exata' | 'heuristica';
export type SaldoParaOtimizacao = Readonly<{ participanteId: string; saldoPendenteCentavos: number }>;

export type ResultadoOtimizacao = Readonly<{
  metodo: 'atual' | 'exato' | 'heuristico';
  /** Certifica o número mínimo do plano exato, nunca a quitação dos participantes. */
  otimoComprovado: boolean;
  participantesAtivos: number;
  limiteInferiorTransferencias: number;
  estadosExatosAvaliados: number;
  transferenciasAtuais: readonly SugestaoTransferencia[];
  transferencias: readonly SugestaoTransferencia[];
}>;

function validarSaldos(grupoId: string, saldos: readonly SaldoParaOtimizacao[]): void {
  validarTexto(grupoId, 'ID do grupo');
  if (!Array.isArray(saldos)) throw new TypeError('Os saldos devem ser uma lista.');
  const ids = new Set<string>();
  let soma = 0n;
  for (const saldo of saldos) {
    if (saldo === null || typeof saldo !== 'object' || Array.isArray(saldo)) throw new TypeError('Saldo inválido.');
    validarTexto(saldo.participanteId, 'ID do participante');
    if (ids.has(saldo.participanteId)) throw new Error('ID de participante duplicado.');
    if (!Number.isSafeInteger(saldo.saldoPendenteCentavos)) throw new RangeError('O saldo deve ser um inteiro seguro em centavos.');
    ids.add(saldo.participanteId);
    soma += BigInt(saldo.saldoPendenteCentavos);
  }
  if (soma !== 0n) throw new RangeError('Não existe plano válido: a soma dos saldos deve ser zero.');
}

/** Mesmo critério da alternativa existente: liquidar por ordem de participantes. */
function liquidarPorOrdem(grupoId: string, saldos: readonly SaldoParaOtimizacao[]): SugestaoTransferencia[] {
  const devedores = saldos.filter((s) => s.saldoPendenteCentavos < 0)
    .map((s) => ({ id: s.participanteId, restante: -s.saldoPendenteCentavos }));
  const credores = saldos.filter((s) => s.saldoPendenteCentavos > 0)
    .map((s) => ({ id: s.participanteId, restante: s.saldoPendenteCentavos }));
  const plano: SugestaoTransferencia[] = [];
  let devedor = 0;
  let credor = 0;
  while (devedor < devedores.length && credor < credores.length) {
    const origem = devedores[devedor];
    const destino = credores[credor];
    const valorCentavos = Math.min(origem.restante, destino.restante);
    plano.push({ grupoId, deParticipanteId: origem.id, paraParticipanteId: destino.id, valorCentavos });
    origem.restante -= valorCentavos;
    destino.restante -= valorCentavos;
    if (origem.restante === 0) devedor++;
    if (destino.restante === 0) credor++;
  }
  return plano;
}

/** Ordena pelos valores iniciais absolutos; empates preservam a ordem de entrada. */
function planoHeuristico(grupoId: string, ativos: readonly SaldoParaOtimizacao[]): SugestaoTransferencia[] {
  const ordenados = ativos.map((saldo, indice) => ({ saldo, indice })).sort((a, b) =>
    Math.abs(b.saldo.saldoPendenteCentavos) - Math.abs(a.saldo.saldoPendenteCentavos) || a.indice - b.indice);
  return liquidarPorOrdem(grupoId, ordenados.map((item) => item.saldo));
}

function planoExato(grupoId: string, ativos: readonly SaldoParaOtimizacao[]): SugestaoTransferencia[] {
  const estados = 2 ** ativos.length;
  // Cada entrada é segura: 16 * MAX_SAFE_INTEGER < 2^63. Nenhuma soma usa floats.
  const somas = new BigInt64Array(estados);
  const grupos = new Uint8Array(estados);
  const ultimo = new Int8Array(estados);
  const valores = ativos.map((s) => BigInt(s.saldoPendenteCentavos));
  for (let mascara = 1; mascara < estados; mascara++) {
    const primeiroBit = mascara & -mascara;
    somas[mascara] = somas[mascara ^ primeiroBit] + valores[31 - Math.clz32(primeiroBit)];
    let melhor = -1;
    // Escolhe o último participante de uma ordem que maximiza os prefixos zero.
    for (let bits = mascara; bits !== 0; bits &= bits - 1) {
      const bit = bits & -bits;
      const quantidade = grupos[mascara ^ bit] + (somas[mascara] === 0n ? 1 : 0);
      if (quantidade > melhor) {
        melhor = quantidade;
        grupos[mascara] = quantidade;
        ultimo[mascara] = 31 - Math.clz32(bit);
      }
    }
  }
  const ordem: number[] = [];
  for (let mascara = estados - 1; mascara !== 0; mascara ^= 1 << ultimo[mascara]) ordem.push(ultimo[mascara]);
  ordem.reverse();
  const plano: SugestaoTransferencia[] = [];
  let componente: SaldoParaOtimizacao[] = [];
  let soma = 0n;
  for (const indice of ordem) {
    componente.push(ativos[indice]);
    soma += valores[indice];
    if (soma === 0n) {
      plano.push(...liquidarPorOrdem(grupoId, componente));
      componente = [];
    }
  }
  if (plano.length !== ativos.length - grupos[estados - 1]) throw new Error('Falha ao reconstruir o plano mínimo.');
  return plano;
}

/** Confere também a direção: nenhum credor envia, nem devedor recebe ou paga a mais. */
function conferirPlano(grupoId: string, saldos: readonly SaldoParaOtimizacao[], plano: readonly SugestaoTransferencia[]): void {
  const restantes = new Map(saldos.map((s) => [s.participanteId, BigInt(s.saldoPendenteCentavos)]));
  for (const transferencia of plano) {
    const origem = restantes.get(transferencia.deParticipanteId);
    const destino = restantes.get(transferencia.paraParticipanteId);
    if (transferencia.grupoId !== grupoId || origem === undefined || destino === undefined
      || origem >= 0n || destino <= 0n || !Number.isSafeInteger(transferencia.valorCentavos) || transferencia.valorCentavos <= 0) {
      throw new Error('Plano de transferências inconsistente.');
    }
    const valor = BigInt(transferencia.valorCentavos);
    if (valor > -origem || valor > destino) throw new Error('Transferência acima do saldo pendente.');
    restantes.set(transferencia.deParticipanteId, origem + valor);
    restantes.set(transferencia.paraParticipanteId, destino - valor);
  }
  if ([...restantes.values()].some((valor) => valor !== 0n)) throw new Error('O plano não conserva os saldos.');
}

function congelarPlano(plano: readonly SugestaoTransferencia[]): readonly SugestaoTransferencia[] {
  return Object.freeze(plano.map((transferencia) => Object.freeze({ ...transferencia })));
}

/**
 * Otimiza somente sugestões exatas para um único grupo, sem alterar as entradas.
 * Auto: busca exata até 16 saldos ativos; acima disso, heurística O(n log n).
 * Exata explícita acima do limite é rejeitada; atual preserva a ordem existente.
 * A heurística só substitui o plano atual se usar menos transferências.
 * A ordem dos participantes é parte do contrato e decide empates.
 */
export function otimizarTransferencias(
  grupoId: string, saldos: readonly SaldoParaOtimizacao[], estrategia: EstrategiaOtimizacao = 'auto',
): ResultadoOtimizacao {
  if (!['auto', 'atual', 'exata', 'heuristica'].includes(estrategia)) throw new RangeError('Estratégia de otimização inválida.');
  validarSaldos(grupoId, saldos);
  const ativos = saldos.filter((s) => s.saldoPendenteCentavos !== 0);
  if (estrategia === 'exata' && ativos.length > LIMITE_PARTICIPANTES_EXATOS) {
    throw new RangeError('A busca exata admite no máximo 16 participantes com saldo não zero.');
  }
  const atuais = liquidarPorOrdem(grupoId, ativos);
  let escolhidas = atuais;
  let metodo: ResultadoOtimizacao['metodo'] = 'atual';
  let estadosExatosAvaliados = 0;
  if (estrategia === 'exata' || (estrategia === 'auto' && ativos.length <= LIMITE_PARTICIPANTES_EXATOS)) {
    const exatas = planoExato(grupoId, ativos);
    if (exatas.length > atuais.length) throw new Error('A busca exata produziu um plano pior que a referência.');
    escolhidas = exatas.length < atuais.length ? exatas : atuais;
    metodo = 'exato';
    estadosExatosAvaliados = 2 ** ativos.length - 1;
  } else if (estrategia !== 'atual') {
    const heuristicas = planoHeuristico(grupoId, ativos);
    if (heuristicas.length < atuais.length) {
      escolhidas = heuristicas;
      metodo = 'heuristico';
    }
  }
  conferirPlano(grupoId, saldos, atuais);
  conferirPlano(grupoId, saldos, escolhidas);
  const devedores = ativos.filter((s) => s.saldoPendenteCentavos < 0).length;
  const limiteInferiorTransferencias = Math.max(devedores, ativos.length - devedores);
  return Object.freeze({
    metodo, participantesAtivos: ativos.length, limiteInferiorTransferencias, estadosExatosAvaliados,
    otimoComprovado: metodo === 'exato' || escolhidas.length === limiteInferiorTransferencias,
    transferenciasAtuais: congelarPlano(atuais), transferencias: congelarPlano(escolhidas),
  });
}

/** Usa a projeção da Issue #18 uma única vez; não reaplica pagamentos ou perdões. */
export function sugerirAcertosOtimizados(
  grupo: Grupo, historico: HistoricoAcertos, estrategia: EstrategiaOtimizacao = 'auto',
): ResultadoOtimizacao {
  return otimizarTransferencias(grupo.id, calcularSaldosPendentes(grupo, historico), estrategia);
}

/** Arredondamento da Issue #17 só depois da otimização, sem produzir eventos financeiros. */
export function sugerirAcertosOtimizadosFlexiveis(
  grupo: Grupo, historico: HistoricoAcertos, modalidade: ModalidadeAcertoFlexivel = 'exato',
  estrategia: EstrategiaOtimizacao = 'auto',
): Readonly<{ plano: ResultadoOtimizacao; sugestoes: readonly SugestaoPagamentoFlexivel[] }> {
  const plano = sugerirAcertosOtimizados(grupo, historico, estrategia);
  return Object.freeze({ plano, sugestoes: sugerirPagamentosFlexiveis(plano.transferencias, modalidade) });
}
