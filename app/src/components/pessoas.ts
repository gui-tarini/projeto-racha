/**
 * Regras de apresentação sobre pessoas. Sem React, para testar no Node.
 */
type Pessoa = Readonly<{ id: string; nome: string; acompanhantes?: number }>;
type Conta = Readonly<{ consumidoresIds: readonly string[]; cotas?: readonly number[] }>;

/** Versões antigas cadastravam o acompanhante como pessoa; esses nomes não viram atalho. */
const ACOMPANHANTE_AVULSO = /^acompanhante(?: \d+)? de .+$/i;

function chave(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR');
}

/** "3 pessoas · +2 acomp.": acompanhantes aparecem à parte, sem virar pessoa na lista. */
export function resumoPessoas(pessoas: readonly Pessoa[]): string {
  const extras = pessoas.reduce((total, p) => total + (p.acompanhantes ?? 0), 0);
  const base = `${pessoas.length} ${pessoas.length === 1 ? 'pessoa' : 'pessoas'}`;
  return extras > 0 ? `${base} · +${extras} acomp.` : base;
}

/**
 * Quantos acompanhantes entraram nas contas desta pessoa (o maior número entre as
 * despesas). Vem do que foi lançado, não do cadastro atual.
 */
export function acompanhantesNasContas(contas: readonly Conta[], participanteId: string): number {
  return contas.reduce((maior, conta) => {
    const indice = conta.consumidoresIds.indexOf(participanteId);
    return indice < 0 ? maior : Math.max(maior, (conta.cotas?.[indice] ?? 1) - 1);
  }, 0);
}

/**
 * Nomes já usados em outros rolês e ainda fora deste: os mais repetidos primeiro
 * e, no empate, os do rolê mais novo.
 */
export function nomesFrequentes(
  grupos: readonly Readonly<{ id: string; participantes: readonly Pessoa[] }>[],
  grupoId: string,
  limite = 8,
): readonly string[] {
  const atuais = new Set(grupos.find((g) => g.id === grupoId)?.participantes.map((p) => chave(p.nome)));
  const vistos = new Map<string, { nome: string; rolês: number }>();
  for (const grupo of [...grupos].reverse()) {
    if (grupo.id === grupoId) continue;
    const doGrupo = new Map(grupo.participantes.map((p) => [chave(p.nome), p.nome.trim()]));
    for (const [id, nome] of doGrupo) {
      if (atuais.has(id) || ACOMPANHANTE_AVULSO.test(nome)) continue;
      const anterior = vistos.get(id);
      if (anterior) anterior.rolês++;
      else vistos.set(id, { nome, rolês: 1 });
    }
  }
  // A ordenação é estável: o empate mantém a ordem do rolê mais novo.
  return [...vistos.values()].sort((a, b) => b.rolês - a.rolês).slice(0, limite).map((item) => item.nome);
}
