import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Grupo, Sessao } from '@/domain/modelos';
import { ratearPorCotas, type ParcelaRateio } from '@/domain/rateio-igualitario';
import { presentesAgora } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { limparNome } from '@/features/pessoas';
import { digitarValor } from '@/features/teclado-valor';
import { useAcao } from '@/features/use-acao';
import { formatarCentavos, valorInteiro } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Campo, TecladoValor } from '@/ui/entrada';
import { ChipNome, Contador, LinhaPessoa } from '@/ui/pessoa';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Meta, Secao, Titulo } from '@/ui/texto';
import { color, space } from '@/ui/tema';

/** Atalhos genéricos de qualquer rolê; nada preso a bar, praia ou viagem. */
const RAPIDOS = ['Bebida', 'Comida', 'Mercado', 'Transporte', 'Entrada', 'Hospedagem'];

/**
 * Lançar gasto: valor no teclado próprio (centavos inteiros), o que foi, quem
 * pagou e quem entra. Quem está na mesa já vem marcado, com o +1 de cada um;
 * o −/+ aqui vale só para este gasto.
 */
function LancarGasto({ grupo, sessao, naMesa }: { grupo: Grupo; sessao: Sessao; naMesa: ReadonlySet<string> }) {
  const { registrarDespesa, salvando } = useGrupos();
  const acao = useAcao();
  const envio = useRef<{ ativo: boolean; concluido: boolean; identidade?: { id: string; ocorridoEm: string } }>({ ativo: true, concluido: false });
  useEffect(() => {
    const atual = envio.current;
    atual.ativo = true;
    return () => { atual.ativo = false; };
  }, []);
  const [valor, setValor] = useState(0);
  const [descricao, setDescricao] = useState('');
  const [pagadorId, setPagadorId] = useState(grupo.participantes.length === 1 ? grupo.participantes[0].id : '');
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(() => new Set(naMesa.size > 0 ? naMesa : grupo.participantes.map((p) => p.id)));
  const [excecoes, setExcecoes] = useState<Readonly<Record<string, number>>>({});
  const [tentou, setTentou] = useState(false);

  // Ordem de cadastro: o centavo que sobra segue sempre a mesma regra.
  const consumidores = grupo.participantes.filter((p) => marcados.has(p.id)).map((p) => p.id);
  const acompanhantes = (id: string) => excecoes[id] ?? grupo.participantes.find((p) => p.id === id)?.acompanhantes ?? 0;
  const cotas = consumidores.map((id) => 1 + acompanhantes(id));
  let parcelas: ParcelaRateio[] = [];
  if (consumidores.length > 0) parcelas = ratearPorCotas(valor, consumidores, cotas);
  const parteDe = (id: string) => parcelas.find((p) => p.participanteId === id)?.valorCentavos;
  // Quem está na mesa aparece primeiro como pagador provável.
  const ordemPagador = [...grupo.participantes].sort((a, b) => Number(naMesa.has(b.id)) - Number(naMesa.has(a.id)));

  const faltas = [valor === 0 && 'quanto foi', !pagadorId && 'quem pagou', consumidores.length === 0 && 'quem entra'].filter(Boolean);

  function alternar(id: string) {
    setMarcados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  }

  function lancar() {
    const atual = envio.current;
    if (!atual.ativo || atual.concluido) return;
    setTentou(true);
    if (faltas.length > 0) return;
    void acao.executar(async () => {
      const identidade = atual.identidade ??= { id: criarId(), ocorridoEm: new Date().toISOString() };
      await registrarDespesa(grupo.id, {
        id: identidade.id, sessaoId: sessao.id, descricao: limparNome(descricao) || 'Gasto', valorCentavos: valor,
        ocorridaEm: identidade.ocorridoEm, pagadorId, consumidoresIds: consumidores, cotas,
      });
      atual.concluido = true;
      if (atual.ativo) router.back();
    });
  }

  const totalCotas = cotas.reduce((soma, n) => soma + n, 0);

  return <Tela rodape={<>
    {tentou && faltas.length > 0 ? <Aviso erro={`Falta ${faltas.join(', ')}.`} /> : null}
    <Aviso erro={acao.erro} />
    <Botao titulo={valor > 0 ? `Lançar ${formatarCentavos(valor)}` : 'Lançar gasto'} carregando={acao.executando || salvando} onPress={lancar} />
  </>}>
    <Bloco gap={space.sm}>
      <Titulo>Quanto foi?</Titulo>
      <View accessible accessibilityRole="text" accessibilityLabel={`Valor: ${formatarCentavos(valor)}`} accessibilityLiveRegion="polite" style={estilos.visor}>
        <DinheiroDestaque centavos={valor} cor={valor === 0 ? color.muted : color.ink} />
      </View>
      {tentou && valor === 0 ? <Meta style={{ color: color.negative }}>Digite o valor no teclado.</Meta> : null}
      <TecladoValor onTecla={(tecla) => setValor((atual) => digitarValor(atual, tecla))} />
    </Bloco>

    <Bloco gap={space.sm}>
      <Secao>O que foi?</Secao>
      <View style={estilos.chips}>
        {RAPIDOS.map((nome) => <ChipNome key={nome} nome={nome} selecionado={descricao === nome}
          onPress={() => setDescricao(descricao === nome ? '' : nome)} />)}
      </View>
      <Campo rotulo="Ou escreva (opcional)" placeholder="Ex.: Rodada de chope" value={RAPIDOS.includes(descricao) ? '' : descricao}
        onChangeText={setDescricao} maxLength={60} returnKeyType="done" />
    </Bloco>

    <Bloco gap={space.sm}>
      <Secao>Quem pagou?</Secao>
      <View accessibilityRole="radiogroup" style={estilos.chips}>
        {ordemPagador.map((p) => <ChipNome key={p.id} nome={p.nome} selecionado={pagadorId === p.id} onPress={() => setPagadorId(p.id)} />)}
      </View>
      {tentou && !pagadorId ? <Meta style={{ color: color.negative }}>Toque em quem pagou.</Meta> : null}
    </Bloco>

    <Bloco gap={space.xs}>
      <Secao>Quem entra nessa?</Secao>
      <Apoio>{consumidores.length === 0 ? 'Toque em quem consumiu.'
        : `Divide em ${totalCotas} ${totalCotas === 1 ? 'parte' : 'partes'}. O −/+ muda só este gasto.`}</Apoio>
      <View style={estilos.atalhos}>
        <Link titulo="Todo mundo" onPress={() => setMarcados(new Set(grupo.participantes.map((p) => p.id)))} />
        <Link titulo="Só quem tá na mesa" desabilitado={naMesa.size === 0} onPress={() => setMarcados(new Set(naMesa))} />
      </View>
      {grupo.participantes.map((p) => {
        const marcado = marcados.has(p.id);
        const parte = parteDe(p.id);
        const extras = acompanhantes(p.id);
        return <LinhaPessoa key={p.id} nome={p.nome} acompanhantes={marcado ? extras : 0} marcado={marcado} onAlternar={() => alternar(p.id)}
          estado={marcado ? `${parte !== undefined ? valorInteiro(parte) : '—'}${extras > 0 ? ` · ${extras + 1} partes` : ''}` : 'Fora dessa'}
          direita={marcado ? <Contador nome={p.nome} valor={extras} onChange={(n) => setExcecoes((atual) => ({ ...atual, [p.id]: n }))} /> : null} />;
      })}
      {tentou && consumidores.length === 0 ? <Meta style={{ color: color.negative }}>Marque pelo menos uma pessoa.</Meta> : null}
    </Bloco>
  </Tela>;
}

export default function LancarGastoScreen() {
  const { grupoId, sessaoId } = useLocalSearchParams<{ grupoId: string; sessaoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  const sessao = grupo?.sessoes.find((s) => s.id === sessaoId);
  if (!grupo || !sessao) return <NaoEncontrado oque="Este rolê" />;
  if (sessao.fimEm !== null) {
    return <Tela><Titulo>Conta fechada</Titulo><Apoio>Este rolê já foi fechado. Os gastos continuam no histórico.</Apoio></Tela>;
  }
  if (grupo.participantes.length === 0) {
    return <Tela><Titulo>Mesa vazia</Titulo><Apoio>Chame alguém para a mesa na comanda antes de lançar um gasto.</Apoio></Tela>;
  }
  let naMesa: ReadonlySet<string> = new Set();
  try {
    naMesa = presentesAgora(grupo, sessao, new Date().toISOString());
  } catch {
    // Sem sugestão de presença: todo mundo vem marcado e a pessoa ajusta.
  }
  return <LancarGasto key={`${grupo.id}/${sessao.id}`} grupo={grupo} sessao={sessao} naMesa={naMesa} />;
}

const estilos = StyleSheet.create({
  visor: { minHeight: 72, justifyContent: 'center', borderBottomWidth: 2, borderColor: color.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
});
