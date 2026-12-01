import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { cadastrarParticipante, definirAcompanhantes } from '@/domain/grupos';
import type { Grupo } from '@/domain/modelos';
import { iniciarSessao, registrarEntrada } from '@/domain/sessoes';
import { useGrupos } from '@/features/grupos-contexto';
import { criarId } from '@/features/identificadores';
import { limparNome, nomeGaleraAutomatico, nomeRepetido, nomesFrequentes, resumoPessoas } from '@/features/pessoas';
import { nomePadraoRole, turmasRecentes } from '@/features/roles';
import { useAcao } from '@/features/use-acao';
import { Aviso, Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { Campo } from '@/ui/entrada';
import { ChipNome, Contador, LinhaPessoa, LinhaSelecao } from '@/ui/pessoa';
import { Bloco, EstadoDados, Tela } from '@/ui/tela';
import { Apoio, Meta, Secao, Titulo } from '@/ui/texto';
import { space } from '@/ui/tema';

const NOVA = 'nova';
const GALERAS_VISIVEIS = 4;

/** Pessoa na lista de "quem vem": já cadastrada na galera ou nova (sem id ainda). */
type Convidado = { chave: string; id?: string; nome: string; acompanhantes: number; vem: boolean };

function convidadosDe(grupo: Grupo | undefined): Convidado[] {
  return (grupo?.participantes ?? []).map((p) => ({ chave: p.id, id: p.id, nome: p.nome, acompanhantes: p.acompanhantes ?? 0, vem: true }));
}

/**
 * Começar um rolê numa tela só: nome (opcional), com qual galera e quem já
 * chegou — com o +1 de cada um. Galera nova nasce aqui mesmo, sem cadastro à parte.
 */
function NovoRole({ galeraInicial }: { galeraInicial: string }) {
  const { grupos, criar, atualizar, salvando } = useGrupos();
  const galeras = turmasRecentes(grupos);
  const [escolha, setEscolha] = useState(galeraInicial);
  const [convidados, setConvidados] = useState<Convidado[]>(() => convidadosDe(grupos.find((g) => g.id === galeraInicial)));
  const [nomeRole, setNomeRole] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const acao = useAcao();
  // Se a galera nova foi criada mas o rolê falhou, a nova tentativa reaproveita a mesma galera.
  const galeraCriada = useRef<string | null>(null);

  const galera = grupos.find((g) => g.id === escolha);
  const visiveis = verTodas ? galeras : galeras.filter((g, i) => i < GALERAS_VISIVEIS || g.id === escolha);
  const sugestoes = nomesFrequentes(grupos, galera?.id ?? '', 8).filter((nome) => !nomeRepetido(convidados.map((c) => c.nome), nome));
  const vem = convidados.filter((c) => c.vem);
  const padrao = nomePadraoRole(new Date());

  function escolherGalera(id: string) {
    setEscolha(id);
    setConvidados(convidadosDe(grupos.find((g) => g.id === id)));
  }

  function adicionar(nomeDigitado: string) {
    const nome = limparNome(nomeDigitado);
    if (!nome) return;
    if (nomeRepetido(convidados.map((c) => c.nome), nome)) {
      setErroNome(`${nome} já está na lista.`);
      return;
    }
    setErroNome(null);
    setConvidados((lista) => [...lista, { chave: criarId(), nome, acompanhantes: 0, vem: true }]);
    setNovoNome('');
  }

  function alterar(chave: string, mudanca: Partial<Convidado>) {
    setConvidados((lista) => lista.map((c) => c.chave === chave ? { ...c, ...mudanca } : c));
  }

  function comecar() {
    void acao.executar(async () => {
      if (!galera && !galeraCriada.current) {
        galeraCriada.current = (await criar({ id: criarId(), nome: nomeGaleraAutomatico(vem.map((c) => c.nome)) })).id;
      }
      const grupoId = galera?.id ?? galeraCriada.current!;
      const sessaoId = criarId();
      const agora = new Date().toISOString();
      await atualizar(grupoId, (g) => {
        let proximo = iniciarSessao(g, { id: sessaoId, nome: limparNome(nomeRole) || padrao, inicioEm: agora });
        for (const convidado of convidados) {
          const id = convidado.id ?? criarId();
          if (!convidado.id) {
            if (!convidado.vem) continue;
            proximo = cadastrarParticipante(proximo, { id, nome: convidado.nome, acompanhantes: convidado.acompanhantes });
          } else if ((proximo.participantes.find((p) => p.id === id)?.acompanhantes ?? 0) !== convidado.acompanhantes) {
            proximo = definirAcompanhantes(proximo, id, convidado.acompanhantes);
          }
          if (convidado.vem) proximo = registrarEntrada(proximo, sessaoId, id, agora);
        }
        return proximo;
      });
      // Fecha a folha e mostra a sessão na aba Grupos, com a lista por baixo.
      router.dismissTo({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId, sessaoId } }, { withAnchor: true });
    });
  }

  const resumo = vem.length === 0 ? 'Dá pra começar só com você e chamar a galera depois.'
    : `${resumoPessoas(vem.map((c) => ({ id: c.chave, nome: c.nome, acompanhantes: c.acompanhantes })))} na mesa.`;

  return <Tela rodape={<>
    <Aviso erro={acao.erro} />
    <Meta>{resumo}</Meta>
    <Botao titulo="Abrir a comanda" carregando={acao.executando || salvando} tituloCarregando="Abrindo…" onPress={comecar} />
  </>}>
    <Bloco gap={space.lg}>
      <Titulo>Qual é o rolê?</Titulo>
      <Campo rotulo="Nome do rolê (opcional)" placeholder={padrao} value={nomeRole} onChangeText={setNomeRole}
        returnKeyType="done" maxLength={60} autoCapitalize="sentences" />
    </Bloco>

    {galeras.length > 0 ? <Bloco gap={space.xs}>
      <Secao>Com qual galera?</Secao>
      <View accessibilityRole="radiogroup">
        <LinhaSelecao papel="radio" nome="Galera nova" avatar={<AvatarGrupo grupo={null} />}
          marcado={escolha === NOVA} estado="Monte a lista aqui embaixo"
          onAlternar={() => escolherGalera(NOVA)} />
        {visiveis.map((g) => <LinhaSelecao key={g.id} papel="radio" nome={g.nome} avatar={<AvatarGrupo grupo={g} />} marcado={escolha === g.id}
          estado={resumoPessoas(g.participantes)} onAlternar={() => escolherGalera(g.id)} />)}
      </View>
      {galeras.length > visiveis.length ? <Link titulo={`Ver todas as ${galeras.length} galeras`} onPress={() => setVerTodas(true)} /> : null}
    </Bloco> : null}

    <Bloco gap={space.xs}>
      <Secao>Quem já chegou?</Secao>
      <Apoio>Toque para tirar quem não veio. O +1 entra na parte da própria pessoa.</Apoio>
      {convidados.map((c) => <LinhaPessoa key={c.chave} nome={c.nome} acompanhantes={c.acompanhantes} marcado={c.vem}
        estado={c.vem ? 'Tá na mesa' : 'Não veio'} onAlternar={() => alterar(c.chave, { vem: !c.vem })}
        direita={c.vem ? <Contador nome={c.nome} valor={c.acompanhantes} onChange={(n) => alterar(c.chave, { acompanhantes: n })} /> : null} />)}
      <View style={estilos.adicionar}>
        <Campo rotulo="Adicionar pessoa" placeholder="Nome e Enter" value={novoNome} erro={erroNome}
          onChangeText={(t) => { setNovoNome(t); setErroNome(null); }} onSubmitEditing={() => adicionar(novoNome)}
          submitBehavior="submit" returnKeyType="next" maxLength={40} autoCapitalize="words" />
        {novoNome.trim() ? <Botao titulo={`Adicionar ${limparNome(novoNome)}`} variante="secundario" compacto manterTeclado onPress={() => adicionar(novoNome)} /> : null}
      </View>
      {sugestoes.length > 0 ? <View style={estilos.chips}>
        {sugestoes.map((nome) => <ChipNome key={nome} adicionar nome={nome} onPress={() => adicionar(nome)} />)}
      </View> : null}
    </Bloco>
  </Tela>;
}

export default function NovoRoleScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId?: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  // `?grupoId=nova` pede galera nova; sem parâmetro, sugere a galera mais recente.
  const pedido = typeof grupoId === 'string' && (grupoId === NOVA || grupos.some((g) => g.id === grupoId)) ? grupoId : null;
  const inicial = pedido ?? turmasRecentes(grupos)[0]?.id ?? NOVA;
  return <NovoRole galeraInicial={inicial} />;
}

const estilos = StyleSheet.create({
  adicionar: { gap: space.sm, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
