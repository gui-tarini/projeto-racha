import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { criarRepositorioGrupos, type BancoLocal, type ConexaoLocal, type RepositorioGrupos } from './repositorio-grupos';

let abertura: Promise<RepositorioGrupos> | null = null;

function adaptarConexao(banco: SQLiteDatabase): ConexaoLocal {
  return {
    execAsync: (sql) => banco.execAsync(sql),
    getAllAsync: (sql, parametros = []) => banco.getAllAsync(sql, parametros),
    runAsync: (sql, parametros) => banco.runAsync(sql, parametros),
  };
}

async function abrirBanco(): Promise<RepositorioGrupos> {
  const banco = await openDatabaseAsync('racha.db');
  try {
    await banco.execAsync('PRAGMA journal_mode = WAL;');
    const adaptador: BancoLocal = {
      ...adaptarConexao(banco),
      withTransactionAsync: (acao) => banco.withExclusiveTransactionAsync((transacao) => acao(adaptarConexao(transacao))),
    };
    return await criarRepositorioGrupos(adaptador);
  } catch (erro) {
    await banco.closeAsync();
    throw erro;
  }
}

export function abrirRepositorio(): Promise<RepositorioGrupos> {
  abertura ??= abrirBanco().catch((erro) => {
    abertura = null;
    throw erro;
  });
  return abertura;
}
