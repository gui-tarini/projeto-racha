import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGrupos } from '@/features/grupos-contexto';
import { formatarData, formatarHora, rolesAbertos, rolesEncerrados, type Role } from '@/features/roles';
import { formatarCentavos } from '@/features/valores';
import { Botao } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Divisoria, LinhaLista } from '@/ui/entrada';
import { Picotado, Recibo } from '@/ui/recibo';
import { Bloco, EstadoDados, Marca, Tela } from '@/ui/tela';
import { Apoio, Corpo, Editorial, Folio, Meta, Secao, Titulo } from '@/ui/texto';
import { ALVO, color, ESCALA_MAXIMA, fonte, radius, space } from '@/ui/tema';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function abrirComanda(role: Role) {
  router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } });
}

function lancarGasto(role: Role) {
  router.push({ pathname: '/grupos/[grupoId]/sessoes/[sessaoId]/despesa', params: { grupoId: role.grupoId, sessaoId: role.sessaoId } });
}

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

/** Comanda aberta: o card inteiro abre o rolê; "+ Gasto" lança direto. */
function ComandaAberta({ role }: { role: Role }) {
  const resumo = `${role.turma} · desde ${formatarHora(role.inicioEm)} · ${plural(role.despesas, 'gasto', 'gastos')}`;
  return <Recibo tom="violeta">
    <Pressable accessibilityRole="button" accessibilityLabel={`Rolê aberto: ${role.nome}. Total ${formatarCentavos(role.totalCentavos)}. ${resumo}`}
      accessibilityHint="Abre a comanda" onPress={() => abrirComanda(role)} style={({ pressed }) => [{ gap: space.sm }, pressed && { opacity: 0.85 }]}>
      <Folio style={{ color: color.highlight }}>ROLÊ ABERTO</Folio>
      <Editorial linha style={estilos.nomeAberto}>{role.nome}</Editorial>
      <DinheiroDestaque centavos={role.totalCentavos} cor={color.highlight} />
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.meta, { color: color.surface }]}>{resumo}</Text>
    </Pressable>
    <Picotado cor={color.lilac} />
    <View style={estilos.acoesCard}>
      <Botao titulo="+ Gasto" variante="destaque" compacto onPress={() => lancarGasto(role)} dica={`Lança um gasto em ${role.nome}`} />
      <Botao titulo="Abrir comanda" variante="secundario" compacto onPress={() => abrirComanda(role)} />
    </View>
  </Recibo>;
}

/** Atalho em texto, sem caixa: título, contagem e seta. */
function Atalho({ titulo, detalhe, onPress }: { titulo: string; detalhe: string; onPress: () => void }) {
  return <LinhaLista rotulo={`${titulo}, ${detalhe}`} onPress={onPress}>
    <Corpo style={{ fontWeight: '700' }}>{titulo}</Corpo>
    <Meta>{detalhe}</Meta>
  </LinhaLista>;
}

/** O agora: rolês abertos, um botão para começar e dois atalhos. O passado fica no Histórico. */
export default function InicioScreen() {
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;

  const abertos = rolesAbertos(grupos);
  const encerrados = rolesEncerrados(grupos);
  const ultimo = encerrados[0];
  const hoje = new Date();
  const primeiraVez = grupos.length === 0;

  return <Tela semCabecalho rodape={<Botao titulo={abertos.length > 0 ? 'Começar outro rolê' : 'Começar um rolê'}
    variante={abertos.length > 0 ? 'secundario' : 'primario'} onPress={() => router.push('/novo-role')} />}>
    <View style={estilos.topo}>
      <Marca />
      <Folio style={{ color: color.muted }}>{`${DIAS[hoje.getDay()]}, ${formatarData(hoje.toISOString()).slice(0, 5)}`.toUpperCase()}</Folio>
    </View>

    {abertos.length > 0 ? <Bloco>
      <Titulo>{abertos.length === 1 ? 'Rolando agora' : `${abertos.length} rolês rolando`}</Titulo>
      {abertos.map((role) => <ComandaAberta key={`${role.grupoId}/${role.sessaoId}`} role={role} />)}
    </Bloco> : <Bloco gap={space.sm}>
      <Titulo>{primeiraVez ? 'Bora rachar?' : 'Nada rolando agora'}</Titulo>
      <Apoio>{primeiraVez
        ? 'Abra uma comanda quando o rolê começar: anote quem pagou o quê e o Racha diz quem paga quem no fim. Tudo fica salvo neste aparelho.'
        : 'Começou um rolê? Abra a comanda e vá lançando os gastos.'}</Apoio>
    </Bloco>}

    {ultimo ? <Bloco gap={space.xs}>
      <Secao>Último rolê</Secao>
      <LinhaLista rotulo={`${ultimo.nome}, ${ultimo.turma}, ${formatarCentavos(ultimo.totalCentavos)}. Ver quem paga quem`}
        onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: ultimo.grupoId } })}>
        <Editorial linha>{ultimo.nome}</Editorial>
        <Meta>{`${ultimo.turma} · ${formatarData(ultimo.fimEm!)} · ${formatarCentavos(ultimo.totalCentavos)}`}</Meta>
        <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[fonte.rotulo, { color: color.action }]}>Ver quem paga quem</Text>
      </LinhaLista>
    </Bloco> : null}

    {!primeiraVez ? <View>
      <Atalho titulo="Histórico" detalhe={encerrados.length === 0 ? 'Nenhum rolê fechado ainda' : `${plural(encerrados.length, 'rolê fechado', 'rolês fechados')} · busque por nome ou pessoa`}
        onPress={() => router.push('/historico')} />
      <Divisoria />
      <Atalho titulo="Galeras" detalhe={`${plural(grupos.length, 'galera', 'galeras')} · pessoas e acompanhantes`} onPress={() => router.push('/turmas')} />
    </View> : null}
  </Tela>;
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  nomeAberto: { color: color.surface, fontSize: 28, lineHeight: 34 },
  acoesCard: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, minHeight: ALVO, borderRadius: radius.button },
});
