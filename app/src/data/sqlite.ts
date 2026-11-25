import { openDatabaseAsync } from 'expo-sqlite';

import { criarRepositorioGrupos, type RepositorioGrupos } from './repositorio-grupos';

let abertura: Promise<RepositorioGrupos> | null = null;

async function abrirBanco(): Promise<RepositorioGrupos> {
  const banco = await openDatabaseAsync('racha.db');
  try {
    await banco.execAsync('PRAGMA journal_mode = WAL;');
    return await criarRepositorioGrupos(banco);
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
