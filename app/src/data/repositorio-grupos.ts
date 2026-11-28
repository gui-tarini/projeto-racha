import type { Grupo } from '../domain/modelos.ts';
import { restaurarGrupo } from './restaurar-grupo.ts';

export type RegistroGrupo = Readonly<{ grupo: Grupo; versao: number }>;
export interface RepositorioGrupos {
  listar(): Promise<readonly RegistroGrupo[]>;
  salvar(grupo: Grupo, versaoEsperada: number | null): Promise<RegistroGrupo>;
}

/** Subconjunto de SQLite usado aqui; permite testes com SQLite real no Node. */
export interface BancoLocal {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string, parametros: (string | number | null)[]): Promise<{ changes: number }>;
  withTransactionAsync(acao: () => Promise<void>): Promise<void>;
}

export async function criarRepositorioGrupos(banco: BancoLocal): Promise<RepositorioGrupos> {
  const [metadados] = await banco.getAllAsync<{ user_version: number }>('PRAGMA user_version');
  if (metadados.user_version > 2) throw new Error('Banco de uma versão mais recente do aplicativo.');
  if (metadados.user_version < 2) {
    await banco.withTransactionAsync(async () => {
      if (metadados.user_version === 0) {
        await banco.execAsync(`
          CREATE TABLE grupos (
            id TEXT PRIMARY KEY NOT NULL,
            versao INTEGER NOT NULL CHECK (versao > 0),
            conteudo TEXT NOT NULL CHECK (json_valid(conteudo))
          );
        `);
      }
      // V2 protege o JSON percentual contra leitores antigos. A tabela e seus
      // registros permanecem intactos; despesas v1 são interpretadas na leitura.
      await banco.execAsync('PRAGMA user_version = 2');
    });
  }
  return {
    async listar() {
      const linhas = await banco.getAllAsync<{ id: string; versao: number; conteudo: string }>(
        'SELECT id, versao, conteudo FROM grupos ORDER BY rowid',
      );
      return Object.freeze(linhas.map((linha) => {
        const grupo = restaurarGrupo(JSON.parse(linha.conteudo));
        if (grupo.id !== linha.id || !Number.isSafeInteger(linha.versao) || linha.versao < 1) {
          throw new Error('Identificação ou versão local inconsistente.');
        }
        return Object.freeze({ grupo, versao: linha.versao });
      }));
    },
    async salvar(grupo, versaoEsperada) {
      const validado = restaurarGrupo(grupo);
      const conteudo = JSON.stringify(validado);
      const versao = versaoEsperada === null ? 1 : versaoEsperada + 1;
      if (!Number.isSafeInteger(versao) || (versaoEsperada !== null && versaoEsperada < 1)) {
        throw new Error('Versão de gravação inválida.');
      }
      const resultado = versaoEsperada === null
        ? await banco.runAsync('INSERT INTO grupos (id, versao, conteudo) VALUES (?, ?, ?)', [grupo.id, versao, conteudo])
        : await banco.runAsync('UPDATE grupos SET versao = ?, conteudo = ? WHERE id = ? AND versao = ?', [versao, conteudo, grupo.id, versaoEsperada]);
      if (resultado.changes !== 1) throw new Error('O grupo foi alterado em outra operação. Reabra o aplicativo para recarregar.');
      return Object.freeze({ grupo: validado, versao });
    },
  };
}
