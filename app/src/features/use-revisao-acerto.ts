import { useEffect, useRef } from 'react';

import { criarId } from '@/features/identificadores';

type Revisao = { id: string; chave?: number; ocorridoEm?: string };

/** Guarda a tentativa antes de renderizar e aposenta o ID ao concluir a revisão. */
export function useRevisaoAcerto() {
  const ativa = useRef<Revisao | null>(null);
  useEffect(() => () => { ativa.current = null; }, []);

  function abrir(chave?: number): string | undefined {
    if (ativa.current && ativa.current.chave === chave) return;
    const id = criarId();
    ativa.current = { id, chave };
    return id;
  }

  return {
    abrir,
    consultar: (id: string) => ativa.current?.id === id ? ativa.current : null,
    fechar: (id: string) => { if (ativa.current?.id === id) ativa.current = null; },
  };
}
