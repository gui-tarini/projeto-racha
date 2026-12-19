import { StyleSheet, Text, View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import type { EventoAcerto, HistoricoAcertos } from '@/domain/modelos-acertos';
import type { Grupo } from '@/domain/modelos';
import { formatarDataHora, historicoFinanceiro } from '@/features/acertos-apresentacao';
import { formatarCentavos } from '@/features/valores';
import { Dinheiro } from '@/ui/dinheiro';
import { Divisoria } from '@/ui/entrada';
import { Icone, type NomeIcone } from '@/ui/icone';
import { Apoio, Corpo, Meta } from '@/ui/texto';
import { color, ESCALA_MAXIMA, radius, space, typography } from '@/ui/tema';

const TONS = {
  neutro: { fundo: color.selected, texto: color.ink },
  positivo: { fundo: color.positiveBackground, texto: color.positive },
  negativo: { fundo: color.negativeBackground, texto: color.negative },
};

const ESTADOS: Record<EventoAcerto['tipo'], {
  titulo: string; icone: NomeIcone; tom: keyof typeof TONS; detalhe?: string;
}> = {
  pagamento_declarado: { titulo: 'Pagamento declarado', icone: 'aguardar', tom: 'neutro', detalhe: 'Aguardando confirmação do credor' },
  pagamento_confirmado: { titulo: 'Pagamento confirmado', icone: 'aprovar', tom: 'positivo', detalhe: 'Confirmado manualmente pelo credor' },
  recebimento_registrado: { titulo: 'Recebimento registrado pelo credor', icone: 'receber', tom: 'positivo', detalhe: 'Registro manual neste aparelho' },
  pagamento_recusado: { titulo: 'Pagamento recusado', icone: 'recusar', tom: 'negativo' },
  pagamento_cancelado: { titulo: 'Pagamento cancelado', icone: 'cancelar', tom: 'neutro' },
  ajuste_proposto: { titulo: 'Perdão proposto', icone: 'revisar', tom: 'neutro', detalhe: 'Aguardando aceite do credor' },
  ajuste_aceito: { titulo: 'Perdão aceito', icone: 'aprovar', tom: 'positivo', detalhe: 'Abatimento da dívida por acordo' },
  ajuste_recusado: { titulo: 'Perdão recusado', icone: 'recusar', tom: 'negativo' },
};

function EventosDoGrupo({ grupo, historico }: { grupo: Grupo; historico: HistoricoAcertos }) {
  const eventos = historicoFinanceiro(grupo, historico);
  if (eventos.length === 0) return <Apoio>Nenhum pagamento ou ajuste registrado neste grupo.</Apoio>;
  return eventos.map((evento, i) => {
    const estado = ESTADOS[evento.tipo];
    const tom = TONS[estado.tom];
    const data = formatarDataHora(evento.ocorridoEm);
    const leitura = [estado.titulo, estado.detalhe, `${evento.de} para ${evento.para}`, formatarCentavos(evento.valorCentavos),
      `Informado por ${evento.autor}`, data, evento.motivo ? `Motivo. ${evento.motivo}` : null].filter(Boolean).join('. ');
    return <View key={evento.id}>
      {i > 0 ? <Divisoria /> : null}
      <View accessible accessibilityLabel={leitura} style={estilos.evento}>
        <View style={[estilos.selo, { backgroundColor: tom.fundo }]}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icone nome={estado.icone} cor={tom.texto} tamanho={16} />
          </View>
          <Text maxFontSizeMultiplier={ESCALA_MAXIMA.texto} style={[typography.label, estilos.seloTexto, { color: tom.texto }]}>
            {estado.titulo}
          </Text>
        </View>
        <View style={estilos.transferencia}>
          <Corpo style={estilos.pessoas}>{`${evento.de} → ${evento.para}`}</Corpo>
          <Dinheiro centavos={evento.valorCentavos} style={estilos.valor} />
        </View>
        {estado.detalhe ? <Meta>{estado.detalhe}</Meta> : null}
        <Meta>{`${data} · informado por ${evento.autor}`}</Meta>
        {evento.motivo ? <Meta>{evento.motivo}</Meta> : null}
      </View>
    </View>;
  });
}

const estilos = StyleSheet.create({
  evento: { gap: space.xs, paddingVertical: space.sm },
  selo: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%',
    paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.receipt, gap: space.xs,
  },
  seloTexto: { flexShrink: 1 },
  transferencia: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space.xs },
  pessoas: { flexGrow: 1, flexShrink: 1, flexBasis: 160, minWidth: 0 },
  valor: { marginLeft: 'auto', maxWidth: '100%', flexShrink: 1 },
});

export function HistoricoAcertosGrupo({ grupo, historico, abertaInicial = false }: {
  grupo: Grupo; historico: HistoricoAcertos; abertaInicial?: boolean;
}) {
  const quantidade = historico.eventos.length;
  return <ComandaExpansivel titulo="Histórico financeiro" discreta abertaInicial={abertaInicial}
    resumo={<Meta>{`${quantidade} ${quantidade === 1 ? 'registro' : 'registros'} · declarações manuais neste aparelho`}</Meta>}>
    <EventosDoGrupo grupo={grupo} historico={historico} />
  </ComandaExpansivel>;
}
