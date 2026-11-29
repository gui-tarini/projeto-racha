/** No navegador não há SQLite configurado; a preferência fica no `localStorage`. */
export async function lerPreferencia(chave: string): Promise<string | null> {
  return globalThis.localStorage?.getItem(chave) ?? null;
}

export async function gravarPreferencia(chave: string, valor: string): Promise<void> {
  globalThis.localStorage?.setItem(chave, valor);
}
