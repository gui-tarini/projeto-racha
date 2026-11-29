import assert from 'node:assert/strict';
import test from 'node:test';

import { buscarRoles, formatarData, nomePadraoRole, rolesAbertos, rolesEncerrados, turmasRecentes } from '../src/features/roles.ts';

const sessao = (id, nome, inicioEm, fimEm, presentes = []) => ({
  id, nome, inicioEm, fimEm,
  presencas: presentes.map((participanteId) => ({ participanteId, entradaEm: inicioEm, saidaEm: fimEm })),
});
const despesa = (sessaoId, valorCentavos, pagadorId, consumidoresIds) => ({ sessaoId, valorCentavos, pagadorId, consumidoresIds });

const GRUPOS = [
  {
    id: 'praia', nome: 'Praia',
    participantes: [{ id: 'j', nome: 'João' }, { id: 'b', nome: 'Bia' }, { id: 't', nome: 'Teo' }],
    sessoes: [
      sessao('s1', 'Churrasco', '2026-01-10T12:00:00.000Z', '2026-01-10T20:00:00.000Z', ['j']),
      sessao('s2', 'Luau', '2026-03-01T12:00:00.000Z', null),
    ],
    despesas: [despesa('s1', 1001, 'b', ['j']), despesa('s1', 2000, 'b', ['b'])],
  },
  {
    id: 'bar', nome: 'Firma',
    participantes: [{ id: 'l', nome: 'Lia' }],
    sessoes: [sessao('s3', 'Happy hour', '2026-02-05T12:00:00.000Z', '2026-02-05T23:00:00.000Z', ['l'])],
    despesas: [],
  },
  { id: 'vazia', nome: 'Nova', participantes: [], sessoes: [], despesas: [] },
];

test('abertos e encerrados são separados, com total em centavos do próprio rolê', () => {
  assert.deepEqual(rolesAbertos(GRUPOS).map((r) => [r.sessaoId, r.totalCentavos]), [['s2', 0]]);
  assert.deepEqual(rolesEncerrados(GRUPOS).map((r) => [r.sessaoId, r.totalCentavos, r.despesas]), [['s3', 0, 0], ['s1', 3001, 2]]);
  assert.deepEqual(rolesEncerrados([]), []);
});

test('participantes do rolê são quem esteve, pagou ou consumiu, não a turma toda', () => {
  const churrasco = rolesEncerrados(GRUPOS).find((r) => r.sessaoId === 's1');
  assert.deepEqual(churrasco.participantes, ['João', 'Bia']);
});

test('busca por rolê, turma ou participante, sem diferenciar acento e maiúscula', () => {
  const roles = rolesEncerrados(GRUPOS);
  const ids = (termo) => buscarRoles(roles, termo).map((r) => r.sessaoId);
  assert.deepEqual(ids(''), ['s3', 's1']);
  assert.deepEqual(ids('   '), ['s3', 's1']);
  assert.deepEqual(ids('CHURRAS'), ['s1']);
  assert.deepEqual(ids('joao'), ['s1']);
  assert.deepEqual(ids('lia'), ['s3']);
  assert.deepEqual(ids('firma'), ['s3']);
  assert.deepEqual(ids('praia bia'), ['s1']);
  assert.deepEqual(ids('teo'), []);
  assert.deepEqual(ids('churrasco lia'), []);
});

test('turmas com rolê mais recente vêm primeiro; sem rolê ficam no fim', () => {
  assert.deepEqual(turmasRecentes(GRUPOS).map((g) => g.id), ['praia', 'bar', 'vazia']);
});

test('data curta e nome padrão usam o dia do aparelho com dois dígitos', () => {
  const dia = new Date(2026, 0, 5, 15, 0);
  assert.equal(formatarData(dia.toISOString()), '05/01/2026');
  assert.equal(nomePadraoRole(dia), 'Rolê de 05/01');
});
