/**
 * Regras de apresentação sobre nomes de pessoas. Sem React, para testar no Node.
 *
 * O domínio ainda não guarda dependente nem responsável. O "+1" da tela vem só
 * do nome "Acompanhante de Fulano": a pessoa continua com saldo próprio e
 * ninguém assume o custo de ninguém. Renomear desfaz o sinal.
 */
type Pessoa = Readonly<{ id: string; nome: string }>;

const FORMATO_ACOMPANHANTE = /^acompanhante(?: \d+)? de (.+)$/i;

function chave(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR');
}

function titularNoNome(nome: string): string | null {
  const partes = FORMATO_ACOMPANHANTE.exec(nome.trim());
  return partes ? chave(partes[1]) : null;
}

/** Próximo nome livre: "Acompanhante de Ana", "Acompanhante 2 de Ana"… */
export function nomeAcompanhante(titular: string, pessoas: readonly Pessoa[]): string {
  const usados = new Set(pessoas.map((p) => chave(p.nome)));
  let nome = `Acompanhante de ${titular.trim()}`;
  for (let numero = 2; usados.has(chave(nome)); numero++) nome = `Acompanhante ${numero} de ${titular.trim()}`;
  return nome;
}

/**
 * O que sinalizar ao lado de uma pessoa. Só liga os nomes quando existe um único
 * titular possível; com dois homônimos, não adivinha.
 */
export function sinaisDePessoa(pessoas: readonly Pessoa[], pessoa: Pessoa): { dependente: boolean; acompanhantes: number } {
  const unico = (nome: string) => pessoas.filter((p) => chave(p.nome) === nome).length === 1;
  const titular = titularNoNome(pessoa.nome);
  if (titular !== null) return { dependente: unico(titular), acompanhantes: 0 };
  const proprio = chave(pessoa.nome);
  return {
    dependente: false,
    acompanhantes: unico(proprio) ? pessoas.filter((p) => titularNoNome(p.nome) === proprio).length : 0,
  };
}

/**
 * Nomes já usados em outros rolês e ainda fora deste: os mais repetidos primeiro
 * e, no empate, os do rolê mais novo. Acompanhantes não viram atalho.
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
      if (atuais.has(id) || titularNoNome(nome) !== null) continue;
      const anterior = vistos.get(id);
      if (anterior) anterior.rolês++;
      else vistos.set(id, { nome, rolês: 1 });
    }
  }
  // A ordenação é estável: o empate mantém a ordem do rolê mais novo.
  return [...vistos.values()].sort((a, b) => b.rolês - a.rolês).slice(0, limite).map((item) => item.nome);
}
