/**
 * Preferências do aparelho (chave → texto), fora do banco financeiro `racha.db`:
 * não mudam o esquema nem entram nas contas. Usa o armazenamento do expo-sqlite.
 */
import Storage from 'expo-sqlite/kv-store';

export function lerPreferencia(chave: string): Promise<string | null> {
  return Storage.getItemAsync(chave);
}

export function gravarPreferencia(chave: string, valor: string): Promise<void> {
  return Storage.setItemAsync(chave, valor);
}
