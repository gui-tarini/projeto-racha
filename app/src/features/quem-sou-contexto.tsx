import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { gravarPreferencia, lerPreferencia } from '@/data/preferencias';

import { escolher, lerEscolhas, type Escolhas } from './quem-sou';

const CHAVE = 'quem-sou';

type Contexto = {
  escolhas: Escolhas;
  carregando: boolean;
  erro: string | null;
  marcar: (grupoId: string, participanteId: string | null) => void;
};
const ContextoQuemSou = createContext<Contexto | null>(null);

export function QuemSouProvider({ children }: { children: ReactNode }) {
  const atual = useRef<Escolhas>({});
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const [escolhas, setEscolhas] = useState<Escolhas>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    lerPreferencia(CHAVE)
      .then((texto) => {
        if (!ativo) return;
        atual.current = lerEscolhas(texto);
        setEscolhas(atual.current);
      })
      .catch(() => { if (ativo) setErro('Não foi possível ler quem é você neste aparelho.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  function marcar(grupoId: string, participanteId: string | null) {
    const proximas = escolher(atual.current, grupoId, participanteId);
    atual.current = proximas;
    setEscolhas(proximas);
    setErro(null);
    // Em fila: a última escolha é sempre a última gravada.
    fila.current = fila.current
      .then(() => gravarPreferencia(CHAVE, JSON.stringify(proximas)))
      .catch(() => setErro('A escolha vale agora, mas não foi salva no aparelho.'));
  }

  return <ContextoQuemSou.Provider value={{ escolhas, carregando, erro, marcar }}>{children}</ContextoQuemSou.Provider>;
}

export function useQuemSou(): Contexto {
  const contexto = useContext(ContextoQuemSou);
  if (!contexto) throw new Error('Contexto de preferência indisponível.');
  return contexto;
}
