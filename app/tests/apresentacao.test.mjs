import assert from 'node:assert/strict';
import test from 'node:test';

import { registrarDespesa } from '../src/domain/despesas.ts';
import { cadastrarParticipante, criarGrupo } from '../src/domain/grupos.ts';
import { encerrarSessao, iniciarSessao, registrarEntrada } from '../src/domain/sessoes.ts';
import { contaDaGalera, contaDoRole, presentesAgora, situacaoSaldo, textoParaCompartilhar } from '../src/features/comanda.ts';
import { limparNome, nomeGaleraAutomatico, nomeRepetido, textoAcompanhantes } from '../src/features/pessoas.ts';
import { agruparPorMes } from '../src/features/roles.ts';
import { digitarValor, MAXIMO_DIGITOS } from '../src/features/teclado-valor.ts';
import { formatarCentavos } from '../src/features/valores.ts';

const T0 = '2026-11-28T22:00:00.000Z';
const T1 = '2026-11-28T22:10:00.000Z';
const T2 = '2026-11-28T23:00:00.000Z';

function galera() {
  let g = criarGrupo({ id: 'g', nome: 'Laje' });
  g = cadastrarParticipante(g, { id: 'ana', nome: 'Ana', acompanhantes: 1 });
  g = cadastrarParticipante(g, { id: 'bia', nome: 'Bia' });
  g = cadastrarParticipante(g, { id: 'caio', nome: 'Caio' });
  g = iniciarSessao(g, { id: 's1', nome: 'Pizza', inicioEm: T0 });
  g = registrarEntrada(g, 's1', 'ana', T0);
  g = registrarEntrada(g, 's1', 'bia', T0);
  return g;
}

test('teclado de valor entra pela direita em centavos inteiros', () => {
  let v = 0;
  for (const tecla of ['1', '2', '5', '0']) v = digitarValor(v, tecla);
  assert.equal(v, 1250);
  assert.equal(formatarCentavos(v), 'R$ 12,50');
  assert.equal(digitarValor(v, 'apagar'), 125);
  assert.equal(digitarValor(v, '00'), 125000);
  assert.equal(digitarValor(v, 'limpar'), 0);
  assert.equal(digitarValor(0, '0'), 0);
  assert.equal(digitarValor(0, '00'), 0);
  assert.equal(digitarValor(0, 'apagar'), 0);
  assert.throws(() => digitarValor(-1, '1'));
  assert.throws(() => digitarValor(1.5, '1'));
});

test('teclado ignora dígitos além do limite sem perder o valor', () => {
  let v = 0;
  for (let i = 0; i < MAXIMO_DIGITOS + 3; i++) v = digitarValor(v, '9');
  assert.equal(v, 99999999999);
  assert.equal(formatarCentavos(v), 'R$ 999.999.999,99');
  assert.equal(digitarValor(9999999999, '00'), 9999999999);
  assert.ok(Number.isSafeInteger(v));
});

test('teclado de acerto admite centavos até o maior inteiro seguro', () => {
  const maximo = Number.MAX_SAFE_INTEGER;
  let valor = 0;
  for (const tecla of String(maximo)) valor = digitarValor(valor, tecla, maximo);
  assert.equal(valor, maximo);
  assert.equal(digitarValor(valor, '1', maximo), maximo);
});

test('acompanhante entra como cota da pessoa no rolê, sem virar linha própria', () => {
  const g = registrarDespesa(galera(), {
    id: 'd1', sessaoId: 's1', descricao: 'Pizza', valorCentavos: 9000, ocorridaEm: T1,
    pagadorId: 'bia', consumidoresIds: ['ana', 'bia'],
  });
  const conta = contaDoRole(g, 's1');
  assert.equal(conta.totalCentavos, 9000);
  assert.deepEqual(conta.saldos.map((s) => [s.nome, s.acompanhantes, s.saldoCentavos]), [
    ['Ana', 1, -6000], ['Bia', 0, 6000],
  ]);
  assert.deepEqual(conta.acertos, [{ de: 'Ana', para: 'Bia', valorCentavos: 6000 }]);
  assert.equal(situacaoSaldo(-1), 'paga');
  assert.equal(situacaoSaldo(0), 'zerado');
  assert.equal(situacaoSaldo(1), 'recebe');
});

test('conta da galera soma todos os rolês e conserva o total', () => {
  let g = registrarDespesa(galera(), {
    id: 'd1', sessaoId: 's1', descricao: 'Pizza', valorCentavos: 10001, ocorridaEm: T1,
    pagadorId: 'ana', consumidoresIds: ['ana', 'bia', 'caio'], cotas: [1, 1, 1],
  });
  g = encerrarSessao(g, 's1', T2);
  g = iniciarSessao(g, { id: 's2', nome: 'Praia', inicioEm: T2 });
  g = registrarDespesa(g, {
    id: 'd2', sessaoId: 's2', descricao: 'Gelo', valorCentavos: 999, ocorridaEm: T2,
    pagadorId: 'caio', consumidoresIds: ['caio'],
  });
  const conta = contaDaGalera(g);
  assert.equal(conta.totalCentavos, 11000);
  assert.equal(conta.saldos.reduce((t, s) => t + s.saldoCentavos, 0), 0);
  const transferido = conta.acertos.reduce((t, a) => t + a.valorCentavos, 0);
  const devido = conta.saldos.filter((s) => s.saldoCentavos < 0).reduce((t, s) => t - s.saldoCentavos, 0);
  assert.equal(transferido, devido);
  assert.deepEqual(contaDoRole(g, 's2').saldos.map((s) => s.nome), ['Caio']);
  assert.throws(() => contaDoRole(g, 'nada'));
});

test('quem está na mesa não quebra com relógio voltando nem com rolê fechado', () => {
  const g = galera();
  const sessao = g.sessoes[0];
  assert.deepEqual([...presentesAgora(g, sessao, '2026-11-28T21:00:00.000Z')], ['ana', 'bia']);
  const fechado = encerrarSessao(g, 's1', T2);
  assert.deepEqual([...presentesAgora(fechado, fechado.sessoes[0], '2027-01-01T00:00:00.000Z')], []);
});

test('texto para compartilhar lista quem paga quem e avisa que nada foi pago', () => {
  const g = registrarDespesa(galera(), {
    id: 'd1', sessaoId: 's1', descricao: 'Pizza', valorCentavos: 123456789, ocorridaEm: T1,
    pagadorId: 'bia', consumidoresIds: ['ana'], cotas: [1],
  });
  const texto = textoParaCompartilhar('Pizza', contaDoRole(g, 's1'));
  assert.match(texto, /Ana → Bia: R\$ 1\.234\.567,89/);
  assert.match(texto, /só calcula/);
  assert.match(textoParaCompartilhar('Vazio', contaDoRole(galera(), 's1')), /ninguém deve ninguém/);
});

test('nomes de pessoas e de galera', () => {
  assert.equal(limparNome('  ana   paula '), 'ana paula');
  assert.ok(nomeRepetido(['Ana', 'Bia'], '  ana '));
  assert.ok(!nomeRepetido(['Ana'], 'Ana Paula'));
  assert.equal(nomeGaleraAutomatico([]), 'Galera');
  assert.equal(nomeGaleraAutomatico(['Ana']), 'Galera de Ana');
  assert.equal(nomeGaleraAutomatico(['Ana', ' Bia ']), 'Ana e Bia');
  assert.equal(nomeGaleraAutomatico(['Ana', 'Bia', 'Caio']), 'Ana, Bia e Caio');
  assert.equal(nomeGaleraAutomatico(['Ana', 'Bia', 'Caio', 'Duda', 'Edu']), 'Ana, Bia e mais 3');
  assert.equal(textoAcompanhantes(0), 'sem acompanhante');
  assert.equal(textoAcompanhantes(1), 'com 1 acompanhante');
  assert.equal(textoAcompanhantes(3), 'com 3 acompanhantes');
});

test('histórico separado por mês, na ordem recebida', () => {
  const role = (id, fimEm) => ({ sessaoId: id, inicioEm: fimEm, fimEm });
  const meses = agruparPorMes([
    role('a', '2026-11-20T15:00:00.000Z'), role('b', '2026-11-02T15:00:00.000Z'), role('c', '2026-03-10T15:00:00.000Z'),
  ]);
  assert.deepEqual(meses.map((m) => [m.titulo, m.roles.map((r) => r.sessaoId)]), [
    ['Novembro de 2026', ['a', 'b']], ['Março de 2026', ['c']],
  ]);
  assert.deepEqual(agruparPorMes([]), []);
});

test('valor em destaque diminui a fonte pelo tamanho, sem cortar dígitos', async () => {
  const { tamanhoValorDestaque, valorInteiro } = await import('../src/features/valores.ts');
  assert.equal(tamanhoValorDestaque(valorInteiro(0)), 46);
  assert.equal(valorInteiro(0), 'R$ 0,00');
  assert.equal(tamanhoValorDestaque(valorInteiro(123456)), 40);
  assert.equal(tamanhoValorDestaque(valorInteiro(123456789)), 32);
  assert.equal(tamanhoValorDestaque(valorInteiro(99999999999)), 28);
  assert.equal(valorInteiro(99999999999), 'R$ 999.999.999,99');
  assert.ok(!valorInteiro(123456789).includes(' '));
});
