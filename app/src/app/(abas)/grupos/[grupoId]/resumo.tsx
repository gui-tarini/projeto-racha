import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';

import type { ModalidadeAcertoFlexivel } from '@/domain/acerto-flexivel';
import type { Grupo } from '@/domain/modelos';
import { acertosFlexiveisDaGalera, contaDaGalera, textoParaCompartilharAcertoFlexivel } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { useAcao } from '@/features/use-acao';
import { Aviso, Botao } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Divisoria } from '@/ui/entrada';
import { LinhaAcerto, LinhaAcertoFlexivel, Picotado, Recibo, Saldo } from '@/ui/recibo';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Editorial, Folio, Meta, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

/**
 * O acerto da galera: primeiro "quem paga quem", que é o que todo mundo quer
 * saber; os saldos explicam a conta logo abaixo. Nada é pago pelo app.
 */
function Acertos({ grupo }: { grupo: Grupo }) {
  const [modalidade, setModalidade] = useState<ModalidadeAcertoFlexivel>('exato');
  const compartilhamento = useAcao();
  const conta = contaDaGalera(grupo);
  const propostas = acertosFlexiveisDaGalera(grupo, modalidade);
  const rolesComGasto = new Set(conta.despesas.map((d) => d.sessaoId)).size;
  const abertos = grupo.sessoes.filter((s) => s.fimEm === null).length;

  return <Tela rodape={conta.despesas.length > 0 ? <Botao titulo="Mandar no grupo"
    carregando={compartilhamento.executando} tituloCarregando="Abrindo…"
    onPress={() => void compartilhamento.executar(() => Share.share({
      message: textoParaCompartilharAcertoFlexivel(grupo.nome, conta, propostas, modalidade),
    }))} /> : undefined}>
    <Bloco gap={space.xs}>
      <Folio>QUEM PAGA QUEM</Folio>
      <Editorial>{grupo.nome}</Editorial>
    </Bloco>

    <Recibo>
      <Meta>Gasto total da galera</Meta>
      <DinheiroDestaque centavos={conta.totalCentavos} />
      <Picotado />
      <Meta>{`${rolesComGasto} ${rolesComGasto === 1 ? 'rolê com gasto' : 'rolês com gasto'} · ${conta.despesas.length} ${conta.despesas.length === 1 ? 'gasto' : 'gastos'}`}</Meta>
    </Recibo>

    {abertos > 0 ? <Aviso mensagem={`Tem ${abertos === 1 ? 'um rolê aberto' : `${abertos} rolês abertos`}: o acerto ainda pode mudar.`} /> : null}
    <Aviso erro={compartilhamento.erro} />

    {conta.despesas.length === 0 ? <Apoio>Sem gastos ainda. Quando alguém lançar, a conta aparece aqui.</Apoio> : <>
      <Bloco gap={space.xs}>
        <Secao>Transferências</Secao>
        {propostas.length > 0 ? <Bloco gap={space.xs}>
          <Meta>Como prefere ver os acertos?</Meta>
          <Botao titulo="Exato — com centavos" compacto variante={modalidade === 'exato' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'exato'} dica="Mostra os valores exatos das dívidas."
            onPress={() => setModalidade('exato')} />
          <Botao titulo="Leve — valores arredondados" compacto variante={modalidade === 'leve' ? 'primario' : 'secundario'}
            selecionado={modalidade === 'leve'} dica="Mostra propostas opcionais, com a dívida exata e as diferenças."
            onPress={() => setModalidade('leve')} />
        </Bloco> : null}
        {propostas.length === 0 ? <Apoio>Tudo certo: ninguém deve ninguém.</Apoio>
          : modalidade === 'exato'
            ? propostas.map((a, i) => <LinhaAcerto key={i} acerto={{ de: a.de, para: a.para, valorCentavos: a.valorExatoCentavos }} />)
            : propostas.map((a, i) => <LinhaAcertoFlexivel key={i} acerto={a} />)}
        <Meta>{modalidade === 'leve'
          ? 'Valores arredondados são só sugestões. O valor exato continua valendo; centavos acima ou abaixo não são pagos nem perdoados automaticamente.'
          : 'O Racha só calcula. Marcar como pago e Pix ficam com vocês.'}</Meta>
      </Bloco>
      <Bloco gap={space.xs}>
        <Secao>Saldo de cada um</Secao>
        {conta.saldos.map((linha, i) => <Bloco key={linha.participanteId} gap={0}>{i > 0 ? <Divisoria /> : null}<Saldo linha={linha} /></Bloco>)}
      </Bloco>
    </>}
  </Tela>;
}

export default function AcertosScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <Acertos key={grupo.id} grupo={grupo} /> : <NaoEncontrado oque="Esta galera" />;
}
