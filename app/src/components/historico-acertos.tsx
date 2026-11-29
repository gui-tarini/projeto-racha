import { View } from 'react-native';

import { ComandaExpansivel } from '@/components/comanda-expansivel';
import type { HistoricoAcertos } from '@/domain/modelos-acertos';
import type { Grupo } from '@/domain/modelos';
import { formatarDataHora, historicoFinanceiro } from '@/features/acertos-apresentacao';
import { formatarCentavos } from '@/features/valores';
import { Divisoria } from '@/ui/entrada';
import { Bloco } from '@/ui/tela';
import { Apoio, Corpo, Meta } from '@/ui/texto';
import { space } from '@/ui/tema';

export function HistoricoAcertosGrupo({ grupo, historico, abertaInicial = false }: {
  grupo: Grupo; historico: HistoricoAcertos; abertaInicial?: boolean;
}) {
  const eventos = historicoFinanceiro(grupo, historico);
  return <ComandaExpansivel titulo="Histórico financeiro" discreta abertaInicial={abertaInicial}
    resumo={<Meta>{`${eventos.length} ${eventos.length === 1 ? 'registro' : 'registros'} · declarações manuais neste aparelho`}</Meta>}>
    {eventos.length === 0 ? <Apoio>Nenhum pagamento ou ajuste registrado neste grupo.</Apoio> : eventos.map((evento, i) => {
      const data = formatarDataHora(evento.ocorridoEm);
      return <View key={evento.id}>
        {i > 0 ? <Divisoria /> : null}
        <View accessible accessibilityLabel={`${evento.rotulo}. ${evento.de} para ${evento.para}: ${formatarCentavos(evento.valorCentavos)}. Declarado por ${evento.autor}, ${data}.${evento.motivo ? ` Motivo: ${evento.motivo}` : ''}`}>
          <Bloco gap={space.xs}>
            <Corpo>{evento.rotulo}</Corpo>
            <Meta>{`${evento.de} → ${evento.para} · ${formatarCentavos(evento.valorCentavos)}`}</Meta>
            <Meta>{`${data} · informado por ${evento.autor}`}</Meta>
            {evento.motivo ? <Meta>{evento.motivo}</Meta> : null}
          </Bloco>
        </View>
      </View>;
    })}
  </ComandaExpansivel>;
}
