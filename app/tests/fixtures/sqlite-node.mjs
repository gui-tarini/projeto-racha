import * as sqlite from 'node:sqlite';

// DatabaseSync é o nome disponível no Node 24; Database é o nome atual no Node 26.
const Banco = sqlite.Database ?? sqlite.DatabaseSync;

export function abrirBancoNode(caminho = ':memory:') {
  const nativo = new Banco(caminho);
  const banco = {
    nativo,
    async execAsync(sql) { nativo.exec(sql); },
    async getAllAsync(sql, parametros = []) {
      const consulta = nativo.prepare(sql);
      try { return consulta.all(...parametros); } finally { consulta.close?.(); }
    },
    async runAsync(sql, parametros) {
      const consulta = nativo.prepare(sql);
      try { return consulta.run(...parametros); } finally { consulta.close?.(); }
    },
    async withTransactionAsync(acao) {
      nativo.exec('BEGIN');
      try { await acao(banco); nativo.exec('COMMIT'); }
      catch (erro) { nativo.exec('ROLLBACK'); throw erro; }
    },
  };
  return banco;
}
