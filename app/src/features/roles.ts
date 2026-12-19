/**
 * Visão de "rolê" usada pela Home e pelo Histórico: cada sessão de cada turma
 * (grupo) com seu total. Sem React, para testar no Node.
 */
import type { Grupo, Sessao } from '../domain/modelos.ts';
import { somarCentavos } from '../domain/validacoes.ts';

export type Role = Readonly<{
  grupoId: string;
  sessaoId: string;
  nome: string;
  turma: string;
  inicioEm: string;
  fimEm: string | null;
  totalCentavos: number;
  despesas: number;
  /** Quem esteve, pagou ou consumiu neste rolê (não a turma inteira). */
  participantes: readonly string[];
}>;

function montarRole(grupo: Grupo, sessao: Sessao): Role {
  const despesas = grupo.despesas.filter((d) => d.sessaoId === sessao.id);
  const ids = new Set(sessao.presencas.map((p) => p.participanteId));
  for (const despesa of despesas) {
    ids.add(despesa.pagadorId);
    despesa.consumidoresIds.forEach((id) => ids.add(id));
  }
  return {
    grupoId: grupo.id,
    sessaoId: sessao.id,
    nome: sessao.nome,
    turma: grupo.nome,
    inicioEm: sessao.inicioEm,
    fimEm: sessao.fimEm,
    totalCentavos: despesas.reduce((total, d) => somarCentavos(total, d.valorCentavos), 0),
    despesas: despesas.length,
    participantes: grupo.participantes.filter((p) => ids.has(p.id)).map((p) => p.nome),
  };
}

function todos(grupos: readonly Grupo[]): Role[] {
  return grupos.flatMap((grupo) => grupo.sessoes.map((sessao) => montarRole(grupo, sessao)));
}

/** Rolês usam início enquanto abertos e encerramento após fechar a comanda. */
export function dataDeReferencia(role: Role): string {
  return role.fimEm ?? role.inicioEm;
}

export function rolesConsolidados(grupos: readonly Grupo[]): readonly Role[] {
  const instante = (role: Role) => {
    const data = Date.parse(dataDeReferencia(role));
    return Number.isNaN(data) ? Number.MIN_SAFE_INTEGER : data;
  };
  return todos(grupos).sort((a, b) => instante(b) - instante(a));
}

/** Em aberto, do que começou por último para o mais antigo. */
export function rolesAbertos(grupos: readonly Grupo[]): readonly Role[] {
  return todos(grupos).filter((r) => r.fimEm === null).sort((a, b) => b.inicioEm.localeCompare(a.inicioEm));
}

/** Encerrados, do que terminou por último para o mais antigo. */
export function rolesEncerrados(grupos: readonly Grupo[]): readonly Role[] {
  return todos(grupos).filter((r) => r.fimEm !== null).sort((a, b) => b.fimEm!.localeCompare(a.fimEm!));
}

/** Ignora acentos e maiúsculas: "joao" encontra "João". */
function simplificar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Cada palavra digitada precisa aparecer no nome do rolê, da turma ou de algum
 * participante. Busca vazia devolve tudo.
 */
export function buscarRoles(roles: readonly Role[], termo: string): readonly Role[] {
  const palavras = simplificar(termo).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return roles;
  return roles.filter((role) => {
    const campos = [role.nome, role.turma, ...role.participantes].map(simplificar);
    return palavras.every((palavra) => campos.some((campo) => campo.includes(palavra)));
  });
}

/** Turmas com atividade mais recente primeiro; as sem rolê, da mais nova para a mais antiga. */
export function turmasRecentes(grupos: readonly Grupo[]): readonly Grupo[] {
  const ultimo = (grupo: Grupo) => grupo.sessoes.reduce((maior, s) => (s.inicioEm > maior ? s.inicioEm : maior), '');
  return [...grupos].reverse().sort((a, b) => ultimo(b).localeCompare(ultimo(a)));
}

function doisDigitos(numero: number): string {
  return String(numero).padStart(2, '0');
}

/** Data curta no fuso do aparelho (ex.: "28/11/2026"). */
export function formatarData(instante: string): string {
  const data = new Date(instante);
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/** Nome usado quando a pessoa começa um rolê sem digitar nada. */
export function nomePadraoRole(agora: Date): string {
  return `Rolê de ${doisDigitos(agora.getDate())}/${doisDigitos(agora.getMonth() + 1)}`;
}

/** Hora curta no fuso do aparelho (ex.: "19:40"). */
export function formatarHora(instante: string): string {
  const data = new Date(instante);
  return `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export type GrupoDoMes = Readonly<{ chave: string; titulo: string; roles: readonly Role[] }>;

/**
 * Separa o histórico por mês de encerramento (ou de início, se aberto),
 * mantendo a ordem recebida. Ex.: "Novembro de 2026".
 */
export function agruparPorMes(roles: readonly Role[]): readonly GrupoDoMes[] {
  const grupos: { chave: string; titulo: string; roles: Role[] }[] = [];
  for (const role of roles) {
    const data = new Date(dataDeReferencia(role));
    const temData = !Number.isNaN(data.getTime());
    const chave = temData ? `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}` : 'sem-data';
    let atual = grupos[grupos.length - 1];
    if (!atual || atual.chave !== chave) {
      const mes = MESES[data.getMonth()];
      const titulo = temData ? `${mes[0].toUpperCase()}${mes.slice(1)} de ${data.getFullYear()}` : 'Sem data registrada';
      atual = { chave, titulo, roles: [] };
      grupos.push(atual);
    }
    atual.roles.push(role);
  }
  return grupos;
}
