import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Grupo } from '@/domain/modelos';
import { historicoDaGalera } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { resumoPessoas } from '@/features/pessoas';
import { statusDoGrupo } from '@/features/painel';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { situacaoParaMim } from '@/features/quem-sou';
import { rolesEncerrados, turmasRecentes } from '@/features/roles';
import { Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Bloco, EstadoDados, Marca, Tela } from '@/ui/tela';
import { Apoio, Meta, Titulo } from '@/ui/texto';
import { ALVO, color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';
import { leituraDaSituacao, ValorDoGrupo } from '@/ui/valor-do-grupo';

/** Com sessão aberta, o cartão leva direto à comanda; senão, ao grupo. */
function abrir(grupo: Grupo) {
  const aberta = grupo.sessoes.find((s) => s.fimEm === null);
  if (aberta) router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: grupo.id, sessaoId: aberta.id } });
  else router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } });
}

function CartaoGrupo({ grupo }: { grupo: Grupo }) {
  const { historicos } = useGrupos();
  const { escolhas } = useQuemSou();
  const situacao = situacaoParaMim(grupo, escolhas, historicoDaGalera(grupo, historicos));
  const meta = `${resumoPessoas(grupo.participantes)} · ${statusDoGrupo(grupo, new Date())}`;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${grupo.nome}, ${meta}, ${leituraDaSituacao(situacao)}`}
    onPress={() => abrir(grupo)} style={({ pressed }) => [estilos.cartao, pressed && { backgroundColor: color.selected }]}>
    <View style={estilos.identidade}>
      <AvatarGrupo grupo={grupo} />
      <View style={estilos.textos}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={estilos.nome}>{grupo.nome}</Text>
        <Meta>{meta}</Meta>
      </View>
    </View>
    <ValorDoGrupo situacao={situacao} style={estilos.valor} />
  </Pressable>;
}

export default function GruposScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const ordenados = turmasRecentes(grupos);
  const encerradas = rolesEncerrados(grupos).length;

  return <Tela semCabecalho rodape={<Botao titulo="Novo grupo" variante="secundario"
    dica="Monta o grupo ao começar um rolê"
    onPress={() => router.push({ pathname: '/novo-role', params: { grupoId: 'nova' } })} />}>
    <Marca />
    <Bloco gap={space.xs}>
      <Titulo>Seus grupos</Titulo>
      {grupos.length > 0 ? <Apoio>{`${grupos.length} ${grupos.length === 1 ? 'grupo' : 'grupos'}`}</Apoio> : null}
    </Bloco>

    {ordenados.length > 0 ? <Bloco>
      {ordenados.map((g) => <CartaoGrupo key={g.id} grupo={g} />)}
    </Bloco> : <EstadoVazio titulo="Nenhum grupo ainda" descricao="Seu primeiro grupo nasce quando você começa um rolê." />}

    {encerradas > 0 ? <Link titulo={`Histórico de sessões (${encerradas})`} onPress={() => router.push('/grupos/historico')} /> : null}
  </Tela>;
}

const estilos = StyleSheet.create({
  cartao: {
    gap: space.md, minHeight: ALVO, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: color.border,
    backgroundColor: color.surface, boxShadow: '3px 3px 0px rgba(24,21,60,0.08)',
  },
  identidade: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1, minWidth: 0, gap: space.xs },
  nome: { ...typography.section, color: color.ink },
  valor: { alignSelf: 'flex-end', alignItems: 'flex-end' },
});
