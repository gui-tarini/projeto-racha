import { restaurarHistoricoAcertos } from '../domain/acertos.ts';
import type { HistoricoAcertos } from '../domain/modelos-acertos.ts';
import type { Grupo } from '../domain/modelos.ts';
import { restaurarGrupo } from './restaurar-grupo.ts';

export type RegistroGrupo = Readonly<{ grupo: Grupo; historico: HistoricoAcertos; versao: number }>;
export type LinhaGrupo = { id: string; versao: number; conteudo: string };

export function validarIdentificacao(linha: LinhaGrupo, grupo: Grupo): void {
  if (grupo.id !== linha.id || !Number.isSafeInteger(linha.versao) || linha.versao < 1) {
    throw new Error('Identificação ou versão local inconsistente.');
  }
}

/** Grupo e eventos são uma unidade de gravação; saldos continuam derivados. */
export function serializarRegistro(grupo: Grupo, historico: HistoricoAcertos): string {
  return JSON.stringify({ formato: 2, grupo, historico });
}

export function restaurarRegistro(linha: LinhaGrupo): RegistroGrupo {
  const valor: unknown = JSON.parse(linha.conteudo);
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new Error('Registro financeiro local inválido.');
  }
  const dado = valor as Record<string, unknown>;
  if (dado.formato !== 2) throw new Error('Formato financeiro local incompatível.');
  const grupo = restaurarGrupo(dado.grupo);
  validarIdentificacao(linha, grupo);
  const historico = restaurarHistoricoAcertos(grupo, dado.historico);
  return Object.freeze({ grupo, historico, versao: linha.versao });
}

/** Eventos se referem a despesas imutáveis; correções exigirão política própria. */
export function preservarDespesas(atual: RegistroGrupo, proximo: Grupo): void {
  if (atual.historico.eventos.length === 0) return;
  const prefixo = proximo.despesas.slice(0, atual.grupo.despesas.length);
  if (JSON.stringify(prefixo) !== JSON.stringify(atual.grupo.despesas)) {
    throw new Error('Não é permitido remover, reordenar ou alterar despesas de um grupo com histórico de acertos.');
  }
}
