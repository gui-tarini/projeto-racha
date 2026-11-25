import { useState } from 'react';

import { useAcao } from '@/features/use-acao';

import { Botao, Campo, Feedback } from './mobile';

export function EditarNome({ nome, rotulo, salvar }: { nome: string; rotulo: string; salvar: (nome: string) => Promise<unknown> }) {
  const [valor, setValor] = useState(nome);
  const acao = useAcao();
  return <><Campo rotulo={rotulo} value={valor} onChangeText={setValor} />
    <Feedback {...acao} /><Botao titulo={`Salvar nome: ${nome}`} secundario desabilitado={acao.executando || valor === nome}
      onPress={() => void acao.executar(() => salvar(valor.trim()), 'Nome salvo neste aparelho.')} /></>;
}
