import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import { criarHistoricoAcertos, registrarEventoAcerto, sugerirAcertosPendentes } from '../src/domain/acertos.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { otimizarTransferencias, sugerirAcertosOtimizados } from '../src/domain/otimizacao-transferencias.ts';
import { historicoFinanceiro, painelDeAcertos, planoDeAcertos } from '../src/features/acertos-apresentacao.ts';
import { criarContexto, dadosDespesa } from '../tests/fixtures/nucleo.mjs';

function medir(acao, repeticoes) {
  for (let i = 0; i < 3; i++) acao();
  const tempos = [];
  for (let i = 0; i < repeticoes; i++) {
    const inicio = performance.now();
    acao();
    tempos.push(performance.now() - inicio);
  }
  tempos.sort((a, b) => a - b);
  return Number(tempos[Math.floor(tempos.length / 2)].toFixed(3));
}

const pares = (n) => {
  const valores = Array.from({ length: n }, (_, i) => i + 1);
  return [...valores.map((v) => -v), ...valores.slice().reverse()];
};
const casos = [
  ['4 cruzados', [-2000, -3000, 3000, 2000]],
  ['5 limite heurístico', [-6, -4, 4, 3, 3]],
  ['16 ativos', pares(8)],
  ['100 ativos', pares(50)],
  ['1000 ativos', pares(500)],
  ['10000 ativos', pares(5000)],
];
const linhas = [];
for (const [caso, valores] of casos) {
  const saldos = valores.map((saldoPendenteCentavos, i) => ({ participanteId: `p${i}`, saldoPendenteCentavos }));
  const atual = otimizarTransferencias('benchmark', saldos, 'atual');
  const auto = otimizarTransferencias('benchmark', saldos);
  const heuristica = otimizarTransferencias('benchmark', saldos, 'heuristica');
  assert.ok(auto.transferencias.length <= atual.transferencias.length);
  const repeticoes = valores.length <= 16 ? 25 : 10;
  linhas.push({
    caso, atual: atual.transferencias.length, auto: auto.transferencias.length, heuristica: heuristica.transferencias.length,
    metodoAuto: auto.metodo, otimoAuto: auto.otimoComprovado,
    atualMs: medir(() => otimizarTransferencias('benchmark', saldos, 'atual'), repeticoes),
    autoMs: medir(() => otimizarTransferencias('benchmark', saldos), repeticoes),
    heuristicaMs: medir(() => otimizarTransferencias('benchmark', saldos, 'heuristica'), repeticoes),
    estados: auto.estadosExatosAvaliados,
    tabelasKiB: auto.metodo === 'exato' ? 10 * 2 ** auto.participantesAtivos / 1024 : 0,
  });
}
console.log(`Node ${process.version}; medianas após 3 aquecimentos; 25 execuções até 16 ativos, 10 acima.`);
console.log('Mede somente o núcleo: validação, plano e congelamento. TabelasKiB exclui objetos e custo do runtime.');
console.table(linhas);

// Comparação adicional com a função existente da Issue #18, incluindo a projeção do grupo.
let grupo = criarContexto(4);
for (const [id, valorCentavos, pagadorId, consumidor] of [
  ['a', 2000, 'p3', 'p1'], ['b', 1000, 'p3', 'p2'], ['c', 2000, 'p4', 'p2'],
]) grupo = registrarDespesa(grupo, dadosDespesa({ id, valorCentavos, pagadorId, consumidoresIds: [consumidor] }));
const historico = criarHistoricoAcertos(grupo.id);
const existente = sugerirAcertosPendentes(grupo, historico);
const otimizado = sugerirAcertosOtimizados(grupo, historico);
assert.deepEqual(otimizado.transferenciasAtuais, existente);
console.log('Integração com grupo de 4 participantes, 3 despesas e histórico vazio:');
console.table([
  { algoritmo: 'sugerirAcertosPendentes existente', transferencias: existente.length,
    medianaMs: medir(() => sugerirAcertosPendentes(grupo, historico), 100) },
  { algoritmo: 'sugerirAcertosOtimizados', transferencias: otimizado.transferencias.length,
    medianaMs: medir(() => sugerirAcertosOtimizados(grupo, historico), 100) },
]);

// Custo de leitura fora do núcleo do otimizador. Preparação excluída das medianas.
let frequente = criarContexto(4);
for (let i = 0; i < 50; i++) {
  frequente = registrarDespesa(frequente, dadosDespesa({ id: String(i), valorCentavos: 300, consumidoresIds: ['p2'] }));
}
let trilha = criarHistoricoAcertos(frequente.id);
for (let i = 0; i < 100; i++) {
  const base = { operacaoId: String(i), ocorridoEm: '2032-06-15T22:00:00Z' };
  trilha = registrarEventoAcerto(frequente, trilha, { ...base, id: `d${i}`, tipo: 'pagamento_declarado',
    autorId: 'p2', deParticipanteId: 'p2', paraParticipanteId: 'p1', valorCentavos: 1 }, trilha.versao);
  trilha = registrarEventoAcerto(frequente, trilha, { ...base, id: `c${i}`, tipo: 'pagamento_confirmado', autorId: 'p1' }, trilha.versao);
}
function lerResumo() {
  painelDeAcertos(frequente, trilha);
  return planoDeAcertos(frequente, trilha, 'exato', 'atual');
}
assert.equal(lerResumo().propostas[0].valorExatoCentavos, 14900);
console.log('Leitura inicial do resumo, 4 pessoas, 50 despesas e 200 eventos. Medianas de 5 execuções, sem renderização ou SQLite.');
console.table([
  { leitura: 'histórico recolhido', medianaMs: medir(lerResumo, 5) },
  { leitura: 'histórico expandido', medianaMs: medir(() => { lerResumo(); historicoFinanceiro(frequente, trilha); }, 5) },
]);
