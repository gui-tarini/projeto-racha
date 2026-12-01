import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import { SuperficieComanda } from '@/components/comanda-superficie';
import { SeletorQuemSou } from '@/components/seletor-quem-sou';
import type { Grupo } from '@/domain/modelos';
import { historicoDaGalera } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { statusDoGrupo } from '@/features/painel';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { nomesDisponiveis, situacaoParaMim } from '@/features/quem-sou';
import { rolesAbertos, turmasRecentes, type Role } from '@/features/roles';
import { formatarCentavos } from '@/features/valores';
import { Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Divisoria } from '@/ui/entrada';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Icone } from '@/ui/icone';
import { Bloco, EstadoDados, Marca, Tela } from '@/ui/tela';
import { Apoio, Editorial, Folio, Secao } from '@/ui/texto';
import { color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';
import { leituraDaSituacao, ValorDoGrupo } from '@/ui/valor-do-grupo';

const GRUPOS_NO_INICIO = 3;

/** Atalho principal: não perder a sessão em andamento ao fechar o app. */
function ComandaAberta({ role }: { role: Role }) {
  return <Pressable accessibilityRole="button" accessibilityHint="Abre a comanda"
    accessibilityLabel={`Comanda aberta: ${role.nome}, ${role.turma}, total ${formatarCentavos(role.totalCentavos)}`}
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } }, { withAnchor: true })}
    style={({ pressed }) => pressed && { opacity: 0.85 }}>
    <SuperficieComanda corPapel={color.action}>
      <Folio style={{ color: color.surface }}>COMANDA ABERTA</Folio>
      <Editorial linha style={{ color: color.surface }}>{role.nome}</Editorial>
      <View style={estilos.chamada}>
        <AvatarGrupo grupo={{ id: role.grupoId, nome: role.turma }} compacto />
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, estilos.turma]}>{role.turma}</Text>
      </View>
      <DinheiroDestaque centavos={role.totalCentavos} cor={color.surface} />
      <View style={estilos.chamada}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, { color: color.highlight }]}>Abrir comanda</Text>
        <Icone nome="avancar" cor={color.highlight} tamanho={16} />
      </View>
    </SuperficieComanda>
  </Pressable>;
}

/** Linha de grupo: o que é seu nele (ou, sem "quem é você", o total a acertar). */
function LinhaGrupo({ grupo }: { grupo: Grupo }) {
  const { historicos } = useGrupos();
  const { escolhas } = useQuemSou();
  const situacao = situacaoParaMim(grupo, escolhas, historicoDaGalera(grupo, historicos));
  const status = statusDoGrupo(grupo, new Date());
  return <Pressable accessibilityRole="button" accessibilityLabel={`${grupo.nome}, ${status}, ${leituraDaSituacao(situacao)}`}
    onPress={() => router.push({ pathname: '/grupos/[grupoId]', params: { grupoId: grupo.id } }, { withAnchor: true })}
    style={({ pressed }) => [estilos.linhaGrupo, pressed && { backgroundColor: color.selected }]}>
    <AvatarGrupo grupo={grupo} />
    <View style={estilos.linhaTextos}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, estilos.nome]}>{grupo.nome}</Text>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.muted }]}>{status}</Text>
    </View>
    <ValorDoGrupo situacao={situacao} style={estilos.valor} />
  </Pressable>;
}

function contexto(abertos: readonly Role[]): string {
  if (abertos.length === 1) return `A conta da ${abertos[0].turma} ainda tá rolando.`;
  if (abertos.length > 1) return `${abertos.length} contas ainda tão rolando.`;
  return 'Comece um rolê para registrar os gastos da galera.';
}

export default function InicioScreen() {
  const { grupos, carregando, erro } = useGrupos();
  const identidade = useQuemSou();
  if (carregando || erro) return <EstadoDados />;

  const abertos = rolesAbertos(grupos);
  const recentes = turmasRecentes(grupos).slice(0, GRUPOS_NO_INICIO);
  const nomes = nomesDisponiveis(grupos);

  return <Tela semCabecalho>
    <Marca />
    {!identidade.carregando && (nomes.length > 0 || identidade.nome) ? <ComandaExpansivel discreta
      titulo={identidade.nome ? `Você é: ${identidade.nome}` : 'Quem é você?'}>
      <SeletorQuemSou nomes={nomes} />
    </ComandaExpansivel> : null}
    {grupos.length > 0 ? <Bloco gap={space.xs}>
      <Secao>E aí!</Secao>
      <Apoio>{contexto(abertos)}</Apoio>
    </Bloco> : null}

    {grupos.length === 0 ? <EstadoVazio titulo="Nenhum grupo ainda"
      descricao="Seu primeiro grupo nasce quando você começa um rolê."
      acao={<Botao titulo="Começar um rolê" onPress={() => router.push('/novo-role')} />} />
      : abertos.length > 0 ? <Bloco>
      {abertos.map((role) => <ComandaAberta key={`${role.grupoId}/${role.sessaoId}`} role={role} />)}
    </Bloco> : <Botao titulo="Começar um rolê" onPress={() => router.push('/novo-role')} />}

    {recentes.length > 0 ? <Bloco gap={space.xs}>
      <View style={estilos.topoLista}>
        <Folio style={{ color: color.muted }}>SEUS GRUPOS</Folio>
        <Link titulo="ver todos" onPress={() => router.push('/grupos')} />
      </View>
      {recentes.map((g, i) => <View key={g.id}>{i > 0 ? <Divisoria /> : null}<LinhaGrupo grupo={g} /></View>)}
    </Bloco> : null}

    {grupos.length > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="Ver os acertos"
      onPress={() => router.push('/acertos')} style={({ pressed }) => [estilos.acertos, pressed && { opacity: 0.8 }]}>
      <View style={estilos.linhaTextos}>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, estilos.nome]}>Ver os acertos</Text>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.meta, { color: color.ink }]}>O que é seu em cada grupo, num lugar só</Text>
      </View>
      <Icone nome="avancar" cor={color.ink} tamanho={18} />
    </Pressable> : null}
  </Tela>;
}

const estilos = StyleSheet.create({
  chamada: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  turma: { flexShrink: 1, color: color.surface },
  topoLista: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  linhaGrupo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.sm },
  linhaTextos: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  nome: { fontWeight: '700', color: color.ink },
  valor: { marginLeft: 'auto', alignItems: 'flex-end' },
  acertos: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.button, backgroundColor: color.peach, marginTop: 'auto' },
});
