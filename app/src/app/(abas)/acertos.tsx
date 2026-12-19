import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar as AvatarMini } from '@/components/avatar';
import { LinhaPicotada } from '@/components/linha-picotada';
import { SeletorFiltro } from '@/components/seletor-filtro';
import { saldoLiquidoPrevisto } from '@/features/acertos-apresentacao';
import { chaveContraparte, filtrarAcertos, filtrosDisponiveis, opcoesDeAcertos, SEM_FILTROS, temFiltroDeAcertos, type FiltrosAcertos } from '@/features/filtros-acertos';
import { useGrupos } from '@/features/grupos-contexto';
import { useQuemSou } from '@/features/quem-sou-contexto';
import { meuPainel, meusNomes, meusRegistros, nomesDisponiveis, totaisDosAcertos, type MeuAcerto, type MeuPainel } from '@/features/quem-sou';
import { formatarCentavos, valorInteiro } from '@/features/valores';
import { Aviso, Botao, Link } from '@/ui/acao';
import { AvatarGrupo } from '@/ui/avatar-grupo';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { LinhaLista } from '@/ui/entrada';
import { EstadoVazio } from '@/ui/estado-vazio';
import { Icone } from '@/ui/icone';
import { Avatar } from '@/ui/pessoa';
import { Segmentado } from '@/ui/segmentado';
import { Selo } from '@/ui/selo';
import { Bloco, EstadoDados, Marca, Tela } from '@/ui/tela';
import { Apoio, Corpo, Editorial, Folio, Meta, Titulo } from '@/ui/texto';
import { ALVO, color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

const DIRECOES = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'voce-deve', rotulo: 'A pagar' },
  { valor: 'te-deve', rotulo: 'A receber' },
] as const;

function abrirSeletor() {
  router.push('/quem-sou');
}

/** "Você é: Gui" com lápis: abre o seletor. */
function ChipVoce({ nomes }: { nomes: string | null }) {
  const texto = nomes ? `Você é: ${nomes}` : 'Quem é você?';
  return <Pressable accessibilityRole="button" accessibilityLabel={texto} accessibilityHint="Abre a seleção do seu nome no aplicativo"
    onPress={abrirSeletor} style={({ pressed }) => [estilos.chip, pressed && { opacity: 0.7 }]}>
    {nomes ? <AvatarMini nome={nomes} /> : null}
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, estilos.chipTexto]}>{texto}</Text>
    <Icone nome="editar" cor={color.action} tamanho={16} />
  </Pressable>;
}

function Resumo({ painel }: { painel: MeuPainel }) {
  const { teDevemCentavos: devem, voceDeveCentavos: devo } = painel;
  const saldo = saldoLiquidoPrevisto(painel);
  const direcao = saldo > 0 ? 'entrada' : 'saída';
  const apoio = saldo === 0
    ? 'As entradas e saídas previstas se equilibram.'
    : `Você terá uma ${direcao} líquida de ${formatarCentavos(Math.abs(saldo))}.`;

  return <View style={estilos.resumo}>
    <Editorial linha>{`${valorInteiro(devo)} você deve.`}</Editorial>
    <Editorial linha>{`${valorInteiro(devem)} te devem.`}</Editorial>
    <LinhaPicotada cor={color.border} />
    <Corpo style={estilos.frase}>Saldo líquido previsto</Corpo>
    <DinheiroDestaque centavos={saldo} comSinal />
    <Apoio>{apoio}</Apoio>
    <Meta>Projeção dos acertos pendentes; não compensa dívidas entre grupos.</Meta>
    {painel.semEscolha.length > 0 ? <Meta>Os valores abrangem apenas os grupos em que seu nome está associado.</Meta> : null}
  </View>;
}

function LinhaComQuem({ acerto, grupoRotulo }: { acerto: MeuAcerto; grupoRotulo: string }) {
  const frase = acerto.direcao === 'te-deve' ? `${acerto.nome} te deve` : `Você deve pra ${acerto.nome}`;
  return <Pressable accessibilityRole="button" accessibilityHint="Abre o acerto deste grupo"
    accessibilityLabel={`${frase} ${formatarCentavos(acerto.valorCentavos)}, grupo ${grupoRotulo}`}
    onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: acerto.grupoId } }, { withAnchor: true })}
    style={({ pressed }) => [estilos.linha, pressed && { backgroundColor: color.selected }]}>
    <Avatar nome={acerto.nome} />
    <View style={estilos.textos}>
      <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.body, estilos.frase]}>{frase}</Text>
      <View style={estilos.grupo}>
        <AvatarGrupo grupo={{ id: acerto.grupoId, nome: acerto.grupo }} compacto />
        <Meta style={estilos.grupoTexto}>{grupoRotulo}</Meta>
      </View>
    </View>
    <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.row, estilos.valor]}>{valorInteiro(acerto.valorCentavos)}</Text>
  </Pressable>;
}

function ConsultaAcertos({ acertos, opcoes }: { acertos: readonly MeuAcerto[]; opcoes: ReturnType<typeof opcoesDeAcertos> }) {
  const [filtros, setFiltros] = useState<FiltrosAcertos>(SEM_FILTROS);
  const atuais = filtrosDisponiveis(filtros, opcoes);
  if (atuais !== filtros) setFiltros(atuais);
  const filtrando = temFiltroDeAcertos(atuais);
  if (acertos.length === 0 && !filtrando) return null;
  const resultados = filtrando ? filtrarAcertos(acertos, atuais) : acertos;
  const rotulosGrupos = new Map(opcoes.grupos.map((g) => [g.id, g.rotulo]));
  const limpar = () => setFiltros(SEM_FILTROS);

  return <Bloco gap={space.sm}>
    <Folio style={{ color: color.muted }}>COM QUEM</Folio>
    <Meta>Plano atual, em valores exatos. No grupo, você pode comparar outras sugestões de transferência.</Meta>
    <Segmentado opcoes={DIRECOES} valor={atuais.direcao} onChange={(direcao) => setFiltros((f) => ({ ...f, direcao }))} />
    <View style={estilos.filtros}>
      <SeletorFiltro titulo="Pessoa" todos="Todas as pessoas" opcoes={opcoes.pessoas}
        valor={atuais.pessoa} onChange={(pessoa) => setFiltros((f) => ({ ...f, pessoa }))} />
      <SeletorFiltro titulo="Grupo" todos="Todos os grupos" opcoes={opcoes.grupos.map((g) => ({
        id: g.id, nome: g.rotulo, avatar: <AvatarGrupo grupo={g} compacto />,
      }))} valor={atuais.grupoId} onChange={(grupoId) => setFiltros((f) => ({ ...f, grupoId }))} />
    </View>
    {filtrando ? <Link titulo="Limpar filtros" onPress={limpar} /> : null}
    {filtrando && resultados.length === 0 ? <EstadoVazio titulo="Nenhum acerto encontrado"
      descricao="Experimente mudar os filtros." /> : null}
    {resultados.map((acerto, i) => <View key={chaveContraparte(acerto.grupoId, acerto.contraparteId)}>
      {i > 0 ? <LinhaPicotada cor={color.border} /> : null}
      <LinhaComQuem acerto={acerto} grupoRotulo={rotulosGrupos.get(acerto.grupoId) ?? acerto.grupo} />
    </View>)}
    {filtrando ? <View style={estilos.subtotal}>
      <Corpo style={estilos.frase}>Saldo dos resultados filtrados</Corpo>
      <DinheiroDestaque centavos={saldoLiquidoPrevisto(totaisDosAcertos(resultados))} comSinal />
    </View> : null}
  </Bloco>;
}

/** Só o que envolve você, grupo a grupo. */
export default function AcertosScreen() {
  const { grupos, historicos, carregando, erro } = useGrupos();
  const quemSou = useQuemSou();
  if (carregando || erro) return <EstadoDados />;
  if (quemSou.carregando) return <Tela semCabecalho>
    <Marca />
    <Titulo>Acertos</Titulo>
    <Apoio>Carregando sua escolha…</Apoio>
  </Tela>;
  const painel = meuPainel(grupos, quemSou.escolhas, historicos);
  const registros = meusRegistros(grupos, quemSou.escolhas, historicos);
  const temDecisaoPendente = registros.some((r) => r.aguardando > 0);
  const nomes = quemSou.nome ?? meusNomes(grupos, quemSou.escolhas);
  const gruposComDespesas = grupos.filter((g) => g.despesas.length > 0);
  const temDespesas = gruposComDespesas.length > 0;
  const temGrupoNaSoma = gruposComDespesas.length > painel.semEscolha.length;

  return <Tela semCabecalho>
    <Marca />
    {temGrupoNaSoma || (!temDespesas && nomesDisponiveis(grupos).length > 0) ? <ChipVoce nomes={nomes} /> : null}
    <Bloco gap={space.xs}>
      <Titulo>Acertos</Titulo>
      <Apoio>Só o que é com você — o resto, cada grupo resolve por conta própria.</Apoio>
    </Bloco>
    <Aviso erro={quemSou.erro} />

    {grupos.length === 0 ? <EstadoVazio titulo="Nenhum grupo ainda"
      descricao="Seu primeiro grupo nasce quando você começa um rolê."
      acao={<Botao titulo="Novo grupo" onPress={() => router.push({ pathname: '/novo-role', params: { grupoId: 'nova' } })} />} />
      : !temDespesas ? <EstadoVazio titulo="Nenhuma despesa ainda"
        descricao="Abra uma comanda e registre uma despesa para ver os acertos aqui."
        acao={<Botao titulo="Ver grupos" onPress={() => router.push('/grupos')} />} />
        : !temGrupoNaSoma ? <EstadoVazio titulo={nomes ? 'Confira sua identidade' : 'Quem é você?'}
          descricao={nomes ? 'Seu nome ainda não está associado aos grupos com gastos.' : 'Escolha seu nome para ver o que te devem e o que você deve.'}
          acao={<Botao titulo="Escolher meu nome" onPress={abrirSeletor} />} /> : null}

    {temGrupoNaSoma ? <Resumo painel={painel} /> : null}

    {painel.acertos.length === 0 && temGrupoNaSoma ? <Bloco gap={space.sm}>
      {temDecisaoPendente ? <EstadoVazio titulo="Há registros aguardando decisão"
        descricao="Seu saldo está zerado nos grupos escolhidos. Confira os registros abaixo." />
        : painel.semEscolha.length > 0 ? <EstadoVazio titulo="Há grupos fora da soma"
          descricao="Seu saldo está zerado nos grupos escolhidos. Confira os grupos abaixo." />
          : <><Selo texto="Acertado" /><Apoio>Nada pendente com você nos grupos escolhidos.</Apoio></>}
    </Bloco> : null}

    {temGrupoNaSoma ? <ConsultaAcertos acertos={painel.acertos} opcoes={opcoesDeAcertos(grupos, quemSou.escolhas)} /> : null}

    {painel.semEscolha.length > 0 && temGrupoNaSoma ? <Bloco gap={space.xs}>
      <Folio style={{ color: color.muted }}>FORA DA SOMA</Folio>
      {painel.semEscolha.map((g) => <LinhaLista key={g.id} rotulo={`${g.nome}, sem vínculo com a seleção atual`} dica="Abre a seleção do seu nome" onPress={abrirSeletor}>
        <View style={estilos.grupo}>
          <AvatarGrupo grupo={g} compacto />
          <View style={estilos.grupoTexto}>
            <Corpo style={estilos.frase}>{g.nome}</Corpo>
            <Meta>Sem vínculo com a seleção atual</Meta>
          </View>
        </View>
      </LinhaLista>)}
    </Bloco> : null}

    {registros.length > 0 ? <Bloco gap={space.xs}>
      <Folio>SEUS REGISTROS POR GRUPO</Folio>
      {registros.map(({ grupo, total, aguardando }) => <LinhaLista key={grupo.id}
        rotulo={`${grupo.nome}: ${aguardando > 0 ? `${aguardando} aguardando confirmação ou aceite` : `${total} ${total === 1 ? 'operação' : 'operações'} no histórico`}`}
        dica="Abre as declarações e o histórico financeiro deste grupo"
        onPress={() => router.push({ pathname: '/grupos/[grupoId]/resumo', params: { grupoId: grupo.id, historico: '1' } }, { withAnchor: true })}>
        <View style={estilos.grupo}>
          <AvatarGrupo grupo={grupo} compacto />
          <View style={estilos.grupoTexto}>
            <Corpo>{grupo.nome}</Corpo>
            <Meta>{aguardando > 0 ? `${aguardando} aguardando confirmação ou aceite` : 'Consultar histórico financeiro'}</Meta>
          </View>
        </View>
      </LinhaLista>)}
    </Bloco> : null}

    <Meta style={estilos.rodape}>Os valores consideram pagamentos confirmados e perdões aceitos. A confirmação é manual neste aparelho; o dinheiro é transferido fora do Racha.</Meta>
  </Tela>;
}

const estilos = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: space.sm,
    minHeight: ALVO, paddingHorizontal: space.md, paddingVertical: space.xs,
    borderRadius: radius.field, backgroundColor: color.selected,
  },
  chipTexto: { color: color.action, flexShrink: 1 },
  resumo: {
    gap: space.xs, padding: space.lg, borderRadius: radius.button, borderWidth: 1, borderStyle: 'dashed',
    borderColor: color.outline, backgroundColor: color.surface, transform: [{ rotate: '-0.5deg' }],
  },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, minHeight: 60 },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  grupo: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grupoTexto: { flexShrink: 1, minWidth: 0 },
  frase: { fontWeight: '700', color: color.ink },
  valor: { marginLeft: 'auto', color: color.ink },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  subtotal: { gap: space.xs, borderTopWidth: 1, borderColor: color.border, paddingTop: space.md },
  rodape: { marginTop: 'auto' },
});
