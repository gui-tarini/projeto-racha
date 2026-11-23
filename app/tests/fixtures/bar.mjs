// Dados de demonstração existem somente em testes e documentação.
export const BAR = {
  grupo: { id: 'grupo-bar', nome: 'Bar' },
  participantes: [
    { id: 'ana', nome: 'Ana' }, { id: 'bruno', nome: 'Bruno' },
    { id: 'carla', nome: 'Carla' }, { id: 'diego', nome: 'Diego' },
  ],
  sessao: { id: 'sessao-bar', nome: 'Noite no bar', inicioEm: '2026-11-23T19:00:00-03:00' },
  chegadaPosterior: '2026-11-23T19:30:00-03:00',
  saida: '2026-11-23T20:00:00-03:00',
  encerramento: '2026-11-23T20:05:00-03:00',
  despesas: [
    {
      id: 'despesa-1', sessaoId: 'sessao-bar', descricao: 'Primeira despesa',
      valorCentavos: 10000, ocorridaEm: '2026-11-23T19:10:00-03:00',
      pagadorId: 'ana', consumidoresIds: ['ana', 'bruno'],
    },
    {
      id: 'despesa-2', sessaoId: 'sessao-bar', descricao: 'Segunda despesa',
      valorCentavos: 10000, ocorridaEm: '2026-11-23T19:40:00-03:00',
      pagadorId: 'bruno', consumidoresIds: ['ana', 'bruno', 'carla', 'diego'],
    },
  ],
};
