import type { Grupo } from '../domain/modelos.ts';

export type GrupoRotulado = Pick<Grupo, 'id' | 'nome'> & { rotulo: string };

/** Diferencia nomes iguais na interface. O ID continua sendo a chave da escolha. */
export function rotularGrupos(grupos: readonly Pick<Grupo, 'id' | 'nome'>[]): GrupoRotulado[] {
  const ordenados = [...grupos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id));
  const totais = new Map<string, number>();
  const ocorrencias = new Map<string, number>();
  for (const { nome } of ordenados) totais.set(nome, (totais.get(nome) ?? 0) + 1);
  return ordenados.map(({ id, nome }) => {
    const ordem = (ocorrencias.get(nome) ?? 0) + 1;
    ocorrencias.set(nome, ordem);
    const rotulo = (totais.get(nome) ?? 0) > 1 ? `${nome} (grupo ${ordem})` : nome;
    return { id, nome, rotulo };
  });
}
