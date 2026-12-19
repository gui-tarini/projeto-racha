import type { ReactNode } from 'react';

import { Bloco } from '@/ui/tela';
import { Apoio, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

export function EstadoVazio({ titulo, descricao, acao }: {
  titulo: string; descricao: string; acao?: ReactNode;
}) {
  return <Bloco gap={space.sm}>
    <Secao>{titulo}</Secao>
    <Apoio>{descricao}</Apoio>
    {acao}
  </Bloco>;
}
