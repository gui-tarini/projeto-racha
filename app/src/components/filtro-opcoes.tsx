import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { LinhaSelecao } from '@/ui/pessoa';

type Opcao = { id: string; nome: string; contexto?: string; avatar?: ReactNode };

export function FiltroOpcoes({ titulo, todos, opcoes, valor, onChange }: {
  titulo: string; todos: string; opcoes: readonly Opcao[];
  valor: string | null; onChange: (valor: string | null) => void;
}) {
  const atual = opcoes.find((opcao) => opcao.id === valor);
  const cabecalho = atual ? [titulo, atual.nome, atual.contexto].filter(Boolean).join(' · ') : todos;
  return <ComandaExpansivel discreta titulo={cabecalho}>
    <View accessibilityRole="radiogroup" accessibilityLabel={titulo}>
      <LinhaSelecao papel="radio" nome={todos} avatar={null} marcado={valor === null} onAlternar={() => onChange(null)} />
      {opcoes.map((opcao) => <LinhaSelecao key={opcao.id} papel="radio" nome={opcao.nome}
        avatar={opcao.avatar} estado={opcao.contexto} marcado={valor === opcao.id} onAlternar={() => onChange(opcao.id)} />)}
    </View>
  </ComandaExpansivel>;
}
