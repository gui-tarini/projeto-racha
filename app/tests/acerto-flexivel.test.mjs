import assert from 'node:assert/strict';
import test from 'node:test';

import { sugerirPagamentosFlexiveis } from '../src/domain/acerto-flexivel.ts';
import { registrarDespesa } from '../src/domain/despesas.ts';
import { acertosFlexiveisDaGalera, contaDaGalera, textoParaCompartilharAcertoFlexivel } from '../src/features/comanda.ts';
import { calcularResumoFinanceiro, sugerirAcertos } from '../src/domain/financeiro.ts';
import { criarContexto, dadosDespesa } from './fixtures/nucleo.mjs';

function transferencia(valorCentavos, alteracoes = {}) {
  return {
    grupoId: 'grupo', deParticipanteId: 'ana', paraParticipanteId: 'bruno',
    valorCentavos, ...alteracoes,
  };
}

test('modo exato conserva integralmente os valores e apresenta diferença zero', () => {
  const entrada = [1, 99, 100, 101, 3333, 9999, Number.MAX_SAFE_INTEGER].map((valor) => transferencia(valor));
  const resultado = sugerirPagamentosFlexiveis(entrada, 'exato');
  assert.deepEqual(resultado, entrada.map((item) => ({
    grupoId: item.grupoId,
    deParticipanteId: item.deParticipanteId,
    paraParticipanteId: item.paraParticipanteId,
    valorExatoCentavos: item.valorCentavos,
    valorRecomendadoCentavos: item.valorCentavos,
    diferencaPendenteCentavos: 0,
    excedenteSugeridoCentavos: 0,
    modalidade: 'exato',
  })));
});

test('usa modo exato por padrão, sem ativar arredondamento implicitamente', () => {
  const entrada = [transferencia(3333)];
  assert.deepEqual(sugerirPagamentosFlexiveis(entrada), sugerirPagamentosFlexiveis(entrada, 'exato'));
  assert.equal(sugerirPagamentosFlexiveis(entrada)[0].valorRecomendadoCentavos, 3333);
});

test('modo leve sugere R$ 33,00 para R$ 33,33 e explicita os 33 centavos pendentes', () => {
  assert.deepEqual(sugerirPagamentosFlexiveis([transferencia(3333)], 'leve'), [{
    grupoId: 'grupo', deParticipanteId: 'ana', paraParticipanteId: 'bruno',
    valorExatoCentavos: 3333, valorRecomendadoCentavos: 3300,
    diferencaPendenteCentavos: 33, excedenteSugeridoCentavos: 0, modalidade: 'leve',
  }]);
});

test('arredonda ao real mais próximo; a partir de 50 centavos sobe', () => {
  for (const [exato, recomendado, pendente, excedente] of [
    [101, 100, 1, 0], [149, 100, 49, 0],
    [150, 200, 0, 50], [199, 200, 0, 1],
    [3301, 3300, 1, 0], [3349, 3300, 49, 0],
    [3350, 3400, 0, 50], [3399, 3400, 0, 1],
    [19999, 20000, 0, 1],
  ]) {
    const [sugestao] = sugerirPagamentosFlexiveis([transferencia(exato)], 'leve');
    assert.equal(sugestao.valorRecomendadoCentavos, recomendado);
    assert.equal(sugestao.diferencaPendenteCentavos, pendente);
    assert.equal(sugestao.excedenteSugeridoCentavos, excedente);
    assert.equal(sugestao.modalidade, 'leve');
  }
});

test('dívidas abaixo de R$ 0,50 permanecem exatas para não sugerir zero', () => {
  for (let exato = 1; exato < 50; exato++) {
    const [sugestao] = sugerirPagamentosFlexiveis([transferencia(exato)], 'leve');
    assert.equal(sugestao.valorRecomendadoCentavos, exato);
    assert.equal(sugestao.diferencaPendenteCentavos, 0);
    assert.equal(sugestao.excedenteSugeridoCentavos, 0);
  }
});
test('dívidas de R$ 0,50 a R$ 0,99 sugerem R$ 1,00 e mostram excedente', () => {
  for (let exato = 50; exato < 100; exato++) {
    const [sugestao] = sugerirPagamentosFlexiveis([transferencia(exato)], 'leve');
    assert.equal(sugestao.valorRecomendadoCentavos, 100);
    assert.equal(sugestao.diferencaPendenteCentavos, 0);
    assert.equal(sugestao.excedenteSugeridoCentavos, 100 - exato);
  }
});

test('mantém valores em reais inteiros e a modalidade selecionada', () => {
  for (const valor of [100, 200, 3300, 10000, 9007199254740900]) {
    const [sugestao] = sugerirPagamentosFlexiveis([transferencia(valor)], 'leve');
    assert.equal(sugestao.valorRecomendadoCentavos, valor);
    assert.equal(sugestao.diferencaPendenteCentavos, 0);
    assert.equal(sugestao.excedenteSugeridoCentavos, 0);
    assert.equal(sugestao.modalidade, 'leve');
  }
});

test('preserva ordem, direção e grupo de várias transferências sem agregar ou compensar', () => {
  const entrada = [
    transferencia(3333, { deParticipanteId: 'carla' }),
    transferencia(299, { paraParticipanteId: 'diego' }),
    transferencia(1),
    transferencia(101, { grupoId: 'outro-grupo' }),
  ];
  const resultado = sugerirPagamentosFlexiveis(entrada, 'leve');
  assert.equal(resultado.length, entrada.length);
  resultado.forEach((item, indice) => {
    assert.equal(item.grupoId, entrada[indice].grupoId);
    assert.equal(item.deParticipanteId, entrada[indice].deParticipanteId);
    assert.equal(item.paraParticipanteId, entrada[indice].paraParticipanteId);
    assert.equal(item.valorExatoCentavos, entrada[indice].valorCentavos);
  });
  assert.deepEqual(resultado.map((item) => item.valorRecomendadoCentavos), [3300, 300, 1, 100]);
  assert.deepEqual(resultado.map((item) => item.diferencaPendenteCentavos), [33, 0, 0, 1]);
  assert.deepEqual(resultado.map((item) => item.excedenteSugeridoCentavos), [0, 1, 0, 0]);
});

test('soma separadamente diferenças pendentes e excedentes sem alterar o valor exato', () => {
  const entrada = [3333, 199, 101, 99].map((valor) => transferencia(valor));
  const resultado = sugerirPagamentosFlexiveis(entrada, 'leve');
  const totalExato = resultado.reduce((soma, item) => soma + BigInt(item.valorExatoCentavos), 0n);
  const totalRecomendado = resultado.reduce((soma, item) => soma + BigInt(item.valorRecomendadoCentavos), 0n);
  const totalPendente = resultado.reduce((soma, item) => soma + BigInt(item.diferencaPendenteCentavos), 0n);
  const totalExcedente = resultado.reduce((soma, item) => soma + BigInt(item.excedenteSugeridoCentavos), 0n);
  assert.equal(totalPendente, 34n);
  assert.equal(totalExcedente, 2n);
  assert.equal(totalExato + totalExcedente, totalRecomendado + totalPendente);
});

test('usa aritmética exata no limite dos inteiros seguros', () => {
  const [sugestao] = sugerirPagamentosFlexiveis([transferencia(Number.MAX_SAFE_INTEGER)], 'leve');
  assert.equal(sugestao.valorExatoCentavos, 9007199254740991);
  assert.equal(sugestao.valorRecomendadoCentavos, Number.MAX_SAFE_INTEGER);
  assert.equal(sugestao.diferencaPendenteCentavos, 0);
  assert.equal(sugestao.excedenteSugeridoCentavos, 0);
  assert.equal(BigInt(sugestao.valorRecomendadoCentavos), BigInt(Number.MAX_SAFE_INTEGER));
});

test('avalia cada transferência sem somas intermediárias que poderiam exceder o limite seguro', () => {
  const resultado = sugerirPagamentosFlexiveis([
    transferencia(Number.MAX_SAFE_INTEGER),
    transferencia(Number.MAX_SAFE_INTEGER, { grupoId: 'outro' }),
  ], 'leve');
  assert.deepEqual(resultado.map((item) => item.diferencaPendenteCentavos), [0, 0]);
  assert.deepEqual(resultado.map((item) => item.excedenteSugeridoCentavos), [0, 0]);
  const exatos = resultado.reduce((soma, item) => soma + BigInt(item.valorExatoCentavos), 0n);
  const recomendados = resultado.reduce((soma, item) => soma + BigInt(item.valorRecomendadoCentavos), 0n);
  assert.equal(exatos, recomendados);
});

test('respeita conservação e limites em milhares de valores e perto do máximo seguro', () => {
  const valores = Array.from({ length: 10000 }, (_, indice) => indice + 1);
  for (let distancia = 0; distancia <= 200; distancia++) valores.push(Number.MAX_SAFE_INTEGER - distancia);
  const entrada = valores.map((valor) => transferencia(valor));
  for (const modalidade of ['exato', 'leve']) {
    sugerirPagamentosFlexiveis(entrada, modalidade).forEach((item, indice) => {
      const exato = valores[indice];
      assert.equal(item.valorExatoCentavos, exato);
      assert.ok(Number.isSafeInteger(item.valorRecomendadoCentavos));
      assert.ok(Number.isSafeInteger(item.diferencaPendenteCentavos));
      assert.ok(Number.isSafeInteger(item.excedenteSugeridoCentavos));
      assert.ok(item.valorRecomendadoCentavos > 0);
      assert.ok(item.diferencaPendenteCentavos >= 0 && item.diferencaPendenteCentavos < 50);
      assert.ok(item.excedenteSugeridoCentavos >= 0 && item.excedenteSugeridoCentavos <= 50);
      assert.equal(BigInt(item.valorRecomendadoCentavos) + BigInt(item.diferencaPendenteCentavos),
        BigInt(exato) + BigInt(item.excedenteSugeridoCentavos));
      if (modalidade === 'exato' || exato < 50) {
        assert.equal(item.valorRecomendadoCentavos, exato);
      } else if (item.valorRecomendadoCentavos !== exato) {
        assert.equal(item.valorRecomendadoCentavos % 100, 0);
      }
    });
  }
});

test('aceita lista vazia em ambos os modos e retorna listas novas congeladas', () => {
  for (const modalidade of ['exato', 'leve']) {
    const entrada = [];
    const resultado = sugerirPagamentosFlexiveis(entrada, modalidade);
    assert.deepEqual(resultado, []);
    assert.notStrictEqual(resultado, entrada);
    assert.ok(Object.isFrozen(resultado));
  }
});

test('não altera nem congela entradas e aceita objetos e listas congelados', () => {
  const entrada = [transferencia(3333), transferencia(99)];
  const antes = structuredClone(entrada);
  const resultado = sugerirPagamentosFlexiveis(entrada, 'leve');
  assert.deepEqual(entrada, antes);
  assert.equal(Object.isFrozen(entrada), false);
  assert.equal(Object.isFrozen(entrada[0]), false);
  const congelada = Object.freeze(entrada.map((item) => Object.freeze(item)));
  assert.deepEqual(sugerirPagamentosFlexiveis(congelada, 'leve'), resultado);
});

test('retorna objetos independentes e imutáveis, sem compartilhar os objetos recebidos', () => {
  const entrada = [transferencia(3333)];
  const resultado = sugerirPagamentosFlexiveis(entrada, 'leve');
  assert.notStrictEqual(resultado[0], entrada[0]);
  entrada[0].valorCentavos = 9999;
  entrada[0].deParticipanteId = 'outro';
  assert.equal(resultado[0].valorExatoCentavos, 3333);
  assert.equal(resultado[0].deParticipanteId, 'ana');
  assert.throws(() => { resultado[0].valorRecomendadoCentavos = 0; }, TypeError);
  assert.throws(() => resultado.push(resultado[0]), TypeError);
});

test('é determinístico e permite alternar os modos a partir dos mesmos acertos exatos', () => {
  const entrada = [transferencia(3333), transferencia(99)];
  for (const modalidade of ['exato', 'leve']) {
    const primeira = sugerirPagamentosFlexiveis(entrada, modalidade);
    for (let repeticao = 0; repeticao < 10; repeticao++) {
      const proxima = sugerirPagamentosFlexiveis(entrada, modalidade);
      assert.deepEqual(proxima, primeira);
      assert.notStrictEqual(proxima, primeira);
      assert.notStrictEqual(proxima[0], primeira[0]);
    }
  }
  assert.equal(sugerirPagamentosFlexiveis(entrada, 'exato')[0].valorRecomendadoCentavos, 3333);
});

test('R$ 100 entre três pessoas mantém parcelas, saldos e sugestões financeiras exatas', () => {
  const grupo = registrarDespesa(criarContexto(3), dadosDespesa({
    valorCentavos: 10000, consumidoresIds: ['p1', 'p2', 'p3'],
  }));
  const antes = JSON.stringify(grupo);
  const parcelas = grupo.despesas[0].parcelas;
  const resumo = calcularResumoFinanceiro(grupo);
  const exatas = sugerirAcertos(grupo);
  const copiaExatas = structuredClone(exatas);
  const leves = sugerirPagamentosFlexiveis(exatas, 'leve');
  assert.deepEqual(parcelas.map((item) => item.valorCentavos), [3334, 3333, 3333]);
  assert.deepEqual(leves.map((item) => item.valorExatoCentavos), [3333, 3333]);
  assert.deepEqual(leves.map((item) => item.valorRecomendadoCentavos), [3300, 3300]);
  assert.deepEqual(leves.map((item) => item.diferencaPendenteCentavos), [33, 33]);
  assert.equal(leves.reduce((soma, item) => soma + item.diferencaPendenteCentavos, 0), 66);
  assert.equal(leves.reduce((soma, item) => soma + item.excedenteSugeridoCentavos, 0), 0);
  assert.deepEqual(exatas, copiaExatas);
  assert.deepEqual(sugerirAcertos(grupo), exatas);
  assert.deepEqual(calcularResumoFinanceiro(grupo), resumo);
  assert.strictEqual(grupo.despesas[0].parcelas, parcelas);
  assert.equal(JSON.stringify(grupo), antes);
});

test('rejeita modalidades desconhecidas mesmo com lista vazia', () => {
  for (const modalidade of ['agressivo', 'EXATO', '', null, 1, {}, false]) {
    assert.throws(() => sugerirPagamentosFlexiveis([], modalidade), {
      name: 'RangeError', message: 'A modalidade deve ser exato ou leve.',
    });
  }
});

test('rejeita entradas que não sejam arrays de sugestões', () => {
  for (const entrada of [null, undefined, {}, 'acertos', 1, true, new Set(), { length: 1 }]) {
    assert.throws(() => sugerirPagamentosFlexiveis(entrada), TypeError);
  }
});

test('rejeita elementos inválidos e posições vazias sem retornar lista parcial', () => {
  for (const item of [null, undefined, [], 'transferência', 1, true, {}, 1n]) {
    assert.throws(() => sugerirPagamentosFlexiveis([transferencia(100), item]), TypeError);
  }
  assert.throws(() => sugerirPagamentosFlexiveis(new Array(2)), TypeError);
  const incompleta = [transferencia(100)];
  incompleta.length = 2;
  assert.throws(() => sugerirPagamentosFlexiveis(incompleta), TypeError);
});

test('exige IDs de grupo, origem e destino como textos não vazios', () => {
  for (const campo of ['grupoId', 'deParticipanteId', 'paraParticipanteId']) {
    for (const valor of ['', '  ', '\t\n', null, undefined, 42, true, {}, 1n]) {
      assert.throws(() => sugerirPagamentosFlexiveis([transferencia(100, { [campo]: valor })]), TypeError);
    }
  }
});

test('rejeita transferência para a própria pessoa e preserva os IDs sem normalização', () => {
  assert.throws(() => sugerirPagamentosFlexiveis([transferencia(100, { paraParticipanteId: 'ana' })]), /distintos/);
  const [sugestao] = sugerirPagamentosFlexiveis([transferencia(100, {
    grupoId: ' grupo ', deParticipanteId: 'ana', paraParticipanteId: 'ANA',
  })]);
  assert.equal(sugestao.grupoId, ' grupo ');
  assert.equal(sugestao.deParticipanteId, 'ana');
  assert.equal(sugestao.paraParticipanteId, 'ANA');
});

test('rejeita valores não positivos, fracionários, não finitos, inseguros e de outros tipos', () => {
  for (const valor of [0, -0, -1, 0.5, 100.1, NaN, Infinity, -Infinity,
    Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER, '3333', null, undefined, true, 3333n, {}, Symbol('valor')]) {
    for (const modalidade of ['exato', 'leve']) {
      assert.throws(() => sugerirPagamentosFlexiveis([transferencia(valor)], modalidade), {
        name: 'RangeError', message: 'O valor exato deve ser um inteiro seguro positivo em centavos.',
      });
    }
  }
});

test('não modifica a entrada quando uma transferência posterior é inválida', () => {
  const entrada = [transferencia(3333), transferencia(-1)];
  const antes = structuredClone(entrada);
  assert.throws(() => sugerirPagamentosFlexiveis(entrada, 'leve'), RangeError);
  assert.deepEqual(entrada, antes);
  assert.equal(Object.isFrozen(entrada), false);
  assert.equal(Object.isFrozen(entrada[0]), false);
});

test('integra modo leve à comanda sem alterar as dívidas exatas', () => {
  const grupo = registrarDespesa(criarContexto(3), dadosDespesa({
    valorCentavos: 10000, consumidoresIds: ['p1', 'p2', 'p3'],
  }));
  const antes = JSON.stringify(grupo);
  const conta = contaDaGalera(grupo);
  const exatos = acertosFlexiveisDaGalera(grupo, 'exato');
  const leves = acertosFlexiveisDaGalera(grupo, 'leve');
  assert.deepEqual(exatos.map((item) => item.valorExatoCentavos), [3333, 3333]);
  assert.deepEqual(exatos.map((item) => item.valorRecomendadoCentavos), [3333, 3333]);
  assert.deepEqual(leves.map((item) => item.valorExatoCentavos), [3333, 3333]);
  assert.deepEqual(leves.map((item) => item.valorRecomendadoCentavos), [3300, 3300]);
  assert.deepEqual(leves.map((item) => item.diferencaPendenteCentavos), [33, 33]);
  assert.deepEqual(conta.acertos.map((item) => item.valorCentavos), [3333, 3333]);
  assert.equal(JSON.stringify(grupo), antes);
});

test('compartilhamento respeita o modo e não anuncia quitação', () => {
  const grupo = registrarDespesa(criarContexto(3), dadosDespesa({
    valorCentavos: 10000, consumidoresIds: ['p1', 'p2', 'p3'],
  }));
  const conta = contaDaGalera(grupo);
  const leves = acertosFlexiveisDaGalera(grupo, 'leve');
  const textoLeve = textoParaCompartilharAcertoFlexivel('Minha galera', conta, leves, 'leve');
  assert.match(textoLeve, /Sugestões de acerto/);
  assert.match(textoLeve, /R\\$ 33,00/);
  assert.match(textoLeve, /R\\$ 33,33/);
  assert.match(textoLeve, /faltariam/i);
  assert.match(textoLeve, /Nenhum pagamento ou perdão foi registrado/);
  assert.ok(textoLeve.includes('\\n'));
  assert.equal(textoLeve.includes('\\\\n'), false);
  const exatos = acertosFlexiveisDaGalera(grupo, 'exato');
  const textoExato = textoParaCompartilharAcertoFlexivel('Minha galera', conta, exatos, 'exato');
  assert.match(textoExato, /Acertos exatos/);
  assert.doesNotMatch(textoExato, /faltariam|acima da dívida/);
});
