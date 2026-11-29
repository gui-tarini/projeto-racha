import { criarHistoricoAcertos, registrarEventoAcerto, restaurarHistoricoAcertos } from '../domain/acertos.ts';
import type { DadosEventoAcerto } from '../domain/modelos-acertos.ts';
import type { Grupo } from '../domain/modelos.ts';
import { validarTexto } from '../domain/validacoes.ts';
import { preservarDespesas, restaurarRegistro, serializarRegistro, validarIdentificacao, type LinhaGrupo, type RegistroGrupo } from './registro-financeiro.ts';
import { restaurarGrupo } from './restaurar-grupo.ts';

export type { RegistroGrupo } from './registro-financeiro.ts';
export interface RepositorioGrupos {
  listar(): Promise<readonly RegistroGrupo[]>;
  consultar(id: string): Promise<RegistroGrupo | undefined>;
  salvar(grupo: Grupo, versaoEsperada: number | null): Promise<RegistroGrupo>;
  registrarAcerto(grupoId: string, dados: DadosEventoAcerto, versaoEsperada: number): Promise<RegistroGrupo>;
}

/** Subconjunto de SQLite usado também pelo adaptador de testes no Node. */
export interface ConexaoLocal {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string, parametros?: (string | number | null)[]): Promise<T[]>;
  runAsync(sql: string, parametros: (string | number | null)[]): Promise<{ changes: number }>;
}

export interface BancoLocal extends ConexaoLocal {
  /** Toda consulta da operação deve usar a conexão recebida no callback. */
  withTransactionAsync(acao: (transacao: ConexaoLocal) => Promise<void>): Promise<void>;
}

async function transacionar<T>(banco: BancoLocal, acao: (transacao: ConexaoLocal) => Promise<T>): Promise<T> {
  let resultado!: T;
  await banco.withTransactionAsync(async (transacao) => { resultado = await acao(transacao); });
  return resultado;
}

// Impede um escritor antigo, já aberto, de substituir o agregado por JSON v1.
const FORMATO_INVALIDO = `
  json_extract(NEW.conteudo, '$.formato') IS NOT 2
  OR json_type(NEW.conteudo, '$.grupo') IS NOT 'object'
  OR json_extract(NEW.conteudo, '$.grupo.id') IS NOT NEW.id
  OR json_type(NEW.conteudo, '$.historico') IS NOT 'object'
  OR json_extract(NEW.conteudo, '$.historico.grupoId') IS NOT NEW.id
  OR json_type(NEW.conteudo, '$.historico.versao') IS NOT 'integer'
  OR json_type(NEW.conteudo, '$.historico.eventos') IS NOT 'array'
  OR json_extract(NEW.conteudo, '$.historico.versao') IS NOT json_array_length(NEW.conteudo, '$.historico.eventos')
`;

async function migrar(banco: BancoLocal): Promise<void> {
  await transacionar(banco, async (transacao) => {
    const [metadados] = await transacao.getAllAsync<{ user_version: number }>('PRAGMA user_version');
    if (metadados.user_version < 0) throw new Error('Versão do banco local inválida.');
    if (metadados.user_version > 2) throw new Error('Banco de uma versão mais recente do aplicativo.');
    if (metadados.user_version === 2) return;
    if (metadados.user_version === 0) {
      await transacao.execAsync(`CREATE TABLE grupos (
        id TEXT PRIMARY KEY NOT NULL,
        versao INTEGER NOT NULL CHECK (versao > 0),
        conteudo TEXT NOT NULL CHECK (json_valid(conteudo))
      );`);
    }
    const linhas = await transacao.getAllAsync<LinhaGrupo>('SELECT id, versao, conteudo FROM grupos ORDER BY rowid');
    for (const linha of linhas) {
      const original: unknown = JSON.parse(linha.conteudo);
      const grupo = restaurarGrupo(original);
      validarIdentificacao(linha, grupo);
      // Mantém o JSON original dentro do envelope, inclusive campos opcionais omitidos.
      const conteudo = JSON.stringify({ formato: 2, grupo: original, historico: criarHistoricoAcertos(grupo.id) });
      await transacao.runAsync('UPDATE grupos SET conteudo = ? WHERE id = ?', [conteudo, linha.id]);
    }
    await transacao.execAsync(`
      CREATE TRIGGER grupos_formato_inserir BEFORE INSERT ON grupos WHEN ${FORMATO_INVALIDO}
      BEGIN SELECT RAISE(ABORT, 'Formato financeiro incompatível. Atualize o aplicativo.'); END;
      CREATE TRIGGER grupos_formato_atualizar BEFORE UPDATE ON grupos WHEN ${FORMATO_INVALIDO} OR NEW.id IS NOT OLD.id
      BEGIN SELECT RAISE(ABORT, 'Formato financeiro incompatível. Atualize o aplicativo.'); END;
      CREATE TRIGGER grupos_preservar_historico BEFORE DELETE ON grupos
      WHEN json_array_length(OLD.conteudo, '$.historico.eventos') > 0
      BEGIN SELECT RAISE(ABORT, 'Não é permitido excluir grupo com histórico de acertos.'); END;
      PRAGMA user_version = 2;
    `);
  });
}

function proximaVersao(versao: number): number {
  if (!Number.isSafeInteger(versao) || versao < 1 || !Number.isSafeInteger(versao + 1)) {
    throw new Error('Versão de gravação inválida.');
  }
  return versao + 1;
}

async function carregarAtual(transacao: ConexaoLocal, id: string, versaoEsperada: number): Promise<RegistroGrupo> {
  validarTexto(id, 'ID do grupo');
  proximaVersao(versaoEsperada);
  const [linha] = await transacao.getAllAsync<LinhaGrupo>('SELECT id, versao, conteudo FROM grupos WHERE id = ?', [id]);
  if (!linha || linha.versao !== versaoEsperada) {
    throw new Error('O grupo foi alterado em outra operação ou não existe. Recarregue os dados.');
  }
  return restaurarRegistro(linha);
}

async function gravarAtual(transacao: ConexaoLocal, atual: RegistroGrupo, proximo: RegistroGrupo): Promise<RegistroGrupo> {
  const resultado = await transacao.runAsync('UPDATE grupos SET versao = ?, conteudo = ? WHERE id = ? AND versao = ?', [
    proximo.versao, serializarRegistro(proximo.grupo, proximo.historico), atual.grupo.id, atual.versao,
  ]);
  if (resultado.changes !== 1) throw new Error('O grupo foi alterado em outra operação. Recarregue os dados.');
  return proximo;
}

export async function criarRepositorioGrupos(banco: BancoLocal): Promise<RepositorioGrupos> {
  await migrar(banco);
  let fila: Promise<unknown> = Promise.resolve();
  function enfileirar<T>(acao: () => Promise<T>): Promise<T> {
    const resultado = fila.then(acao);
    fila = resultado.catch(() => undefined);
    return resultado;
  }
  return {
    listar: () => enfileirar(async () => {
      const linhas = await banco.getAllAsync<LinhaGrupo>('SELECT id, versao, conteudo FROM grupos ORDER BY rowid');
      return Object.freeze(linhas.map(restaurarRegistro));
    }),
    consultar: (id) => enfileirar(async () => {
      const [linha] = await banco.getAllAsync<LinhaGrupo>('SELECT id, versao, conteudo FROM grupos WHERE id = ?', [id]);
      return linha ? restaurarRegistro(linha) : undefined;
    }),
    salvar: (grupo, versaoEsperada) => enfileirar(() => transacionar(banco, async (transacao) => {
      const validado = restaurarGrupo(grupo);
      if (versaoEsperada === null) {
        const historico = criarHistoricoAcertos(validado.id);
        await transacao.runAsync('INSERT INTO grupos (id, versao, conteudo) VALUES (?, ?, ?)', [
          validado.id, 1, serializarRegistro(validado, historico),
        ]);
        return Object.freeze({ grupo: validado, historico, versao: 1 });
      }
      const atual = await carregarAtual(transacao, validado.id, versaoEsperada);
      preservarDespesas(atual, validado);
      const historico = restaurarHistoricoAcertos(validado, atual.historico);
      return gravarAtual(transacao, atual, Object.freeze({ grupo: validado, historico, versao: proximaVersao(atual.versao) }));
    })),
    registrarAcerto: (id, dados, versaoEsperada) => enfileirar(() => transacionar(banco, async (transacao) => {
      const atual = await carregarAtual(transacao, id, versaoEsperada);
      const historico = registrarEventoAcerto(atual.grupo, atual.historico, dados, atual.historico.versao);
      return gravarAtual(transacao, atual, Object.freeze({ ...atual, historico, versao: proximaVersao(atual.versao) }));
    })),
  };
}
