import { cadastrarParticipante, criarGrupo } from '../../src/domain/grupos.ts';
import { iniciarSessao } from '../../src/domain/sessoes.ts';

export const INICIO = '2032-06-15T18:00:00Z';
export const DEPOIS = '2032-06-15T19:00:00Z';
export const FIM = '2032-06-15T20:00:00Z';
export const SESSAO_ID = 'encontro';

export function criarContexto(quantidade = 4, grupoId = 'teste') {
  let grupo = criarGrupo({ id: grupoId, nome: 'Encontro de teste' });
  for (let indice = 1; indice <= quantidade; indice++) {
    grupo = cadastrarParticipante(grupo, { id: `p${indice}`, nome: `Pessoa ${indice}` });
  }
  return iniciarSessao(grupo, { id: SESSAO_ID, nome: 'Sessão de teste', inicioEm: INICIO });
}

export function dadosDespesa(alteracoes = {}) {
  return {
    id: 'conta', sessaoId: SESSAO_ID, descricao: 'Consumo de teste',
    valorCentavos: 103, ocorridaEm: DEPOIS, pagadorId: 'p1',
    consumidoresIds: ['p2', 'p3'], ...alteracoes,
  };
}

export function dadosDespesaPercentual(alteracoes = {}) {
  return dadosDespesa({
    valorCentavos: 100,
    consumidoresIds: ['p2', 'p3', 'p4'],
    rateio: {
      modalidade: 'percentual',
      participantes: [
        { participanteId: 'p2', percentualPontosBase: 3333 },
        { participanteId: 'p3', percentualPontosBase: 3333 },
        { participanteId: 'p4', percentualPontosBase: 3334 },
      ],
    },
    ...alteracoes,
  });
}
