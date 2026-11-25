import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { calcularAcertosDaDespesa, type Despesa } from '@/domain/acertos-da-despesa';

export const participantes = ['Gui', 'Bruno', 'Lia', 'Bia'];
export const nomeGrupo = 'República';
export const nomeSessao = 'Pizza de sexta';

const exemplo: Despesa = {
  id: 1,
  descricao: 'Pizzaria',
  totalCentavos: 15600,
  pagador: 'Gui',
  consumidores: participantes,
  partesAssumidas: { Bia: 'Bruno' },
};

const SessaoContext = createContext<{
  despesas: Despesa[];
  salvar: (despesa: Omit<Despesa, 'id'>, id?: number) => void;
} | null>(null);

export function SessaoProvider({ children }: PropsWithChildren) {
  const [despesas, setDespesas] = useState([exemplo]);

  function salvar(despesa: Omit<Despesa, 'id'>, id?: number) {
    setDespesas(atuais => {
      if (id !== undefined) {
        return atuais.map(atual => atual.id === id ? { ...despesa, id } : atual);
      }
      return [...atuais, { ...despesa, id: (atuais.at(-1)?.id ?? 0) + 1 }];
    });
  }

  return <SessaoContext.Provider value={{ despesas, salvar }}>{children}</SessaoContext.Provider>;
}

export function useSessao() {
  const sessao = useContext(SessaoContext);
  if (!sessao) throw new Error('SessaoProvider é obrigatório.');
  return sessao;
}

export function useAcertos() {
  const { despesas } = useSessao();
  const acertos = despesas.flatMap(despesa => calcularAcertosDaDespesa(despesa).map(acerto => ({
    ...acerto,
    despesa,
  })));
  const totais = new Map<string, bigint>();

  for (const acerto of acertos) {
    totais.set(acerto.quemRecebe, (totais.get(acerto.quemRecebe) ?? 0n) + BigInt(acerto.valorCentavos));
  }

  return { acertos, totais };
}
