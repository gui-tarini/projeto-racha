import { useRef, useState } from 'react';

/** Mantém formulário em caso de erro e impede toque duplo antes de renderizar. */
export function useAcao() {
  const trava = useRef(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [executando, setExecutando] = useState(false);
  async function executar(acao: () => Promise<unknown>, sucesso?: string) {
    if (trava.current) return;
    trava.current = true;
    setExecutando(true);
    setMensagem(null);
    setErro(null);
    try {
      await acao();
      setMensagem(sucesso ?? null);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir. Tente novamente.');
    } finally {
      trava.current = false;
      setExecutando(false);
    }
  }
  return { executar, executando, mensagem, erro };
}
