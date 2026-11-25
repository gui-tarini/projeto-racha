import type { RepositorioGrupos } from './repositorio-grupos';

export async function abrirRepositorio(): Promise<RepositorioGrupos> {
  throw new Error('Esta versão usa SQLite no dispositivo. Abra o projeto no Expo Go do iPhone ou Android.');
}
