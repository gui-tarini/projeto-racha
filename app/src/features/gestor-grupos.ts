import type { RegistroGrupo, RepositorioGrupos } from '../data/repositorio-grupos.ts';
import { criarGrupo } from '../domain/grupos.ts';
import type { Grupo } from '../domain/modelos.ts';

/** Serializa operações e publica uma nova versão somente depois de salvar. */
export class GestorGrupos {
  private registros: readonly RegistroGrupo[] = [];
  private fila: Promise<unknown> = Promise.resolve();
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
      const atual = this.registros.find((item) => item.grupo.id === id);
      if (!atual) throw new Error('Grupo não encontrado.');
      const proximo = alterar(atual.grupo);
      if (proximo.id !== id) throw new Error('Não é permitido trocar o ID do grupo.');
      const salvo = await this.repositorio.salvar(proximo, atual.versao);
      this.registros = Object.freeze(this.registros.map((item) => item === atual ? salvo : item));
      return salvo.grupo;
    });
  }
}
