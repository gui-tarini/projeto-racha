import type { RegistroGrupo, RepositorioGrupos } from '../data/repositorio-grupos.ts';
import { calcularSaldosPendentes, consultarOperacoesAcerto } from '../domain/acertos.ts';
import { registrarDespesa, type NovaDespesa } from '../domain/despesas.ts';
import { criarGrupo } from '../domain/grupos.ts';
import type { DadosEventoAcerto, HistoricoAcertos, HistoricosPorGrupo, OperacaoAcerto, SaldoPendenteParticipante } from '../domain/modelos-acertos.ts';
import type { Grupo } from '../domain/modelos.ts';
import { normalizarInstante } from '../domain/validacoes.ts';

export type EstadoAcertos = Readonly<{
  historico: HistoricoAcertos;
  operacoes: readonly OperacaoAcerto[];
  saldosPendentes: readonly SaldoPendenteParticipante[];
}>;

type ConfereGravacao = (registro: RegistroGrupo) => boolean;

const GRAVACAO_ANTERIOR_SALVA = 'O lançamento anterior já foi salvo. Confira o histórico antes de registrar outro.';

/** Serializa operações e publica uma nova versão somente depois de salvar. */
export class GestorGrupos {
  private registros: readonly RegistroGrupo[] = [];
  private fila: Promise<unknown> = Promise.resolve();
  private readonly gravacoesIncertas = new Map<string, ConfereGravacao>();
  private readonly repositorio: RepositorioGrupos;

  constructor(repositorio: RepositorioGrupos) {
    this.repositorio = repositorio;
  }

  private enfileirar<T>(acao: () => Promise<T>): Promise<T> {
    const resultado = this.fila.then(acao);
    this.fila = resultado.catch(() => undefined);
    return resultado;
  }

  listar(): readonly Grupo[] {
    return Object.freeze(this.registros.map((item) => item.grupo));
  }

  listarHistoricos(): HistoricosPorGrupo {
    return Object.freeze(Object.fromEntries(this.registros.map((item) => [item.grupo.id, item.historico])));
  }

  private obterRegistro(id: string): RegistroGrupo {
    const registro = this.registros.find((item) => item.grupo.id === id);
    if (!registro) throw new Error('Grupo não encontrado.');
    return registro;
  }

  private publicar(registro: RegistroGrupo): Grupo {
    this.registros = Object.freeze(this.registros.map((item) => item.grupo.id === registro.grupo.id ? registro : item));
    return registro.grupo;
  }

  /** Uma rejeição pode ocorrer depois do commit, por exemplo ao fechar a conexão. */
  private async conferirGravacao(id: string, confere: ConfereGravacao): Promise<RegistroGrupo | null> {
    let registro: RegistroGrupo | undefined;
    try {
      registro = await this.repositorio.consultar(id);
    } catch (falha) {
      throw new Error('Não foi possível conferir a gravação no banco. Tente novamente para consultar o resultado.', { cause: falha });
    }
    if (!registro) throw new Error('Não foi possível conferir a gravação: grupo ausente do banco.');
    const gravou = confere(registro);
    this.publicar(registro);
    this.gravacoesIncertas.delete(id);
    return gravou ? registro : null;
  }

  private gravarFinanceiro(
    id: string, confere: ConfereGravacao, gravar: (atual: RegistroGrupo) => Promise<RegistroGrupo>,
  ): Promise<Grupo> {
    return this.enfileirar(async () => {
      const incerta = this.gravacoesIncertas.get(id);
      if (incerta) {
        const recuperado = await this.conferirGravacao(id, incerta);
        if (recuperado) {
          if (confere(recuperado)) return recuperado.grupo;
          throw new Error(GRAVACAO_ANTERIOR_SALVA);
        }
      }
      const atual = this.obterRegistro(id);
      if (confere(atual)) throw new Error(GRAVACAO_ANTERIOR_SALVA);
      try {
        return this.publicar(await gravar(atual));
      } catch (falha) {
        this.gravacoesIncertas.set(id, confere);
        const recuperado = await this.conferirGravacao(id, confere);
        if (recuperado) return recuperado.grupo;
        throw falha;
      }
    });
  }

  consultarAcertos(id: string): EstadoAcertos {
    const { grupo, historico } = this.obterRegistro(id);
    return Object.freeze({
      historico,
      operacoes: consultarOperacoesAcerto(grupo, historico),
      saldosPendentes: calcularSaldosPendentes(grupo, historico),
    });
  }

  registrarAcerto(id: string, dados: DadosEventoAcerto): Promise<Grupo> {
    return this.gravarFinanceiro(id, ({ historico }) => historico.eventos.some((evento) =>
      evento.id === dados.id && evento.tipo === dados.tipo && evento.operacaoId === dados.operacaoId
      && evento.autorId === dados.autorId && evento.ocorridoEm === normalizarInstante(dados.ocorridoEm)
      && (!('valorCentavos' in dados) || ('valorCentavos' in evento && evento.valorCentavos === dados.valorCentavos
        && evento.deParticipanteId === dados.deParticipanteId && evento.paraParticipanteId === dados.paraParticipanteId))
      && (!('motivo' in dados) || ('motivo' in evento && evento.motivo === dados.motivo))),
    (atual) => this.repositorio.registrarAcerto(id, dados, atual.versao));
  }

  registrarDespesa(id: string, dados: NovaDespesa & { cotas: readonly number[] }): Promise<Grupo> {
    return this.gravarFinanceiro(id, ({ grupo }) => grupo.despesas.some((despesa) =>
      despesa.id === dados.id && despesa.sessaoId === dados.sessaoId && despesa.descricao === dados.descricao
      && despesa.valorCentavos === dados.valorCentavos && despesa.pagadorId === dados.pagadorId
      && despesa.ocorridaEm === normalizarInstante(dados.ocorridaEm)
      && JSON.stringify(despesa.consumidoresIds) === JSON.stringify(dados.consumidoresIds)
      && JSON.stringify(despesa.cotas ?? despesa.consumidoresIds.map(() => 1)) === JSON.stringify(dados.cotas)),
    (atual) => this.repositorio.salvar(registrarDespesa(atual.grupo, dados), atual.versao));
  }

  carregar(): Promise<void> {
    return this.enfileirar(async () => { this.registros = await this.repositorio.listar(); });
  }

  criar(dados: { id: string; nome: string }): Promise<Grupo> {
    return this.enfileirar(async () => {
      if (this.registros.some((item) => item.grupo.id === dados.id)) throw new Error('ID do grupo já existe.');
      const registro = await this.repositorio.salvar(criarGrupo(dados), null);
      this.registros = Object.freeze([...this.registros, registro]);
      return registro.grupo;
    });
  }

  atualizar(id: string, alterar: (grupo: Grupo) => Grupo): Promise<Grupo> {
    return this.enfileirar(async () => {
      const incerta = this.gravacoesIncertas.get(id);
      if (incerta && await this.conferirGravacao(id, incerta)) throw new Error(GRAVACAO_ANTERIOR_SALVA);
      const atual = this.obterRegistro(id);
      const proximo = alterar(atual.grupo);
      if (proximo.id !== id) throw new Error('Não é permitido trocar o ID do grupo.');
      const salvo = await this.repositorio.salvar(proximo, atual.versao);
      return this.publicar(salvo);
    });
  }
}
