import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { gravarPreferencia, lerPreferencia } from '@/data/preferencias';

import { useGrupos } from './grupos-contexto';
import { escolhasDaIdentidade, gravarIdentidade, lerIdentidade, type Escolhas, type PreferenciaIdentidade } from './quem-sou';

const CHAVE = 'quem-sou';

type Contexto = {
  escolhas: Escolhas;
  nome: string | null;
  carregando: boolean;
  erro: string | null;
  selecionar: (nome: string | null) => void;
};
const ContextoQuemSou = createContext<Contexto | null>(null);

export function QuemSouProvider({ children }: { children: ReactNode }) {
  const { grupos } = useGrupos();
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const ultimaAlteracao = useRef(0);
  const [preferencia, setPreferencia] = useState<PreferenciaIdentidade>({ nome: null, escolhasAntigas: {} });
  const escolhas = useMemo(() => escolhasDaIdentidade(grupos, preferencia), [grupos, preferencia]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    lerPreferencia(CHAVE)
      .then((texto) => {
        if (!ativo) return;
        setPreferencia(lerIdentidade(texto));
      })
      .catch(() => { if (ativo) setErro('Não foi possível ler quem é você neste aparelho.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  function selecionar(nome: string | null) {
    if (carregando) return;
    const revisao = ++ultimaAlteracao.current;
    setPreferencia({ nome, escolhasAntigas: {} });
    setErro(null);
    // Em fila: a última escolha é sempre a última gravada.
    fila.current = fila.current
      .then(() => gravarPreferencia(CHAVE, gravarIdentidade(nome)))
      .catch(() => {
        if (revisao === ultimaAlteracao.current) setErro('A escolha vale agora, mas não foi salva no aparelho.');
      });
  }

  return <ContextoQuemSou.Provider value={{ escolhas, nome: preferencia.nome, carregando, erro, selecionar }}>{children}</ContextoQuemSou.Provider>;
}

export function useQuemSou(): Contexto {
  const contexto = useContext(ContextoQuemSou);
  if (!contexto) throw new Error('Contexto de preferência indisponível.');
  return contexto;
}
