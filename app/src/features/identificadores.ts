let sequencia = 0;

/** IDs locais; colisões também são rejeitadas pelo domínio/repositório. */
export function criarId(): string {
  sequencia++;
  return `${Date.now().toString(36)}-${sequencia.toString(36)}-${Math.random().toString(36).slice(2)}`;
}
