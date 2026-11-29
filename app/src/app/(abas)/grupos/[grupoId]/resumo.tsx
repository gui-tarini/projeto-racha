import { useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';

import type { Grupo } from '@/domain/modelos';
import { contaDaGalera, textoParaCompartilhar } from '@/features/comanda';
import { useGrupos } from '@/features/grupos-contexto';
import { Aviso, Botao } from '@/ui/acao';
import { DinheiroDestaque } from '@/ui/dinheiro';
import { Divisoria } from '@/ui/entrada';
import { LinhaAcerto, Picotado, Recibo, Saldo } from '@/ui/recibo';
import { Bloco, EstadoDados, NaoEncontrado, Tela } from '@/ui/tela';
import { Apoio, Editorial, Folio, Meta, Secao } from '@/ui/texto';
import { space } from '@/ui/tema';

/**
 * O acerto da galera: primeiro "quem paga quem", que é o que todo mundo quer
 * saber; os saldos explicam a conta logo abaixo. Nada é pago pelo app.
 */
function Acertos({ grupo }: { grupo: Grupo }) {
  const conta = contaDaGalera(grupo);
  const rolesComGasto = new Set(conta.despesas.map((d) => d.sessaoId)).size;
  const abertos = grupo.sessoes.filter((s) => s.fimEm === null).length;

  return <Tela rodape={conta.despesas.length > 0 ? <Botao titulo="Mandar no grupo"
    onPress={() => void Share.share({ message: textoParaCompartilhar(grupo.nome, conta) })} /> : undefined}>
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

    {conta.despesas.length === 0 ? <Apoio>Sem gastos ainda. Quando alguém lançar, a conta aparece aqui.</Apoio> : <>
      <Bloco gap={space.xs}>
        <Secao>Transferências</Secao>
        {conta.acertos.length === 0 ? <Apoio>Tudo certo: ninguém deve ninguém.</Apoio>
          : conta.acertos.map((a, i) => <LinhaAcerto key={i} acerto={a} />)}
        <Meta>O Racha só calcula. Marcar como pago e Pix ficam com vocês.</Meta>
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
  return grupo ? <Acertos grupo={grupo} /> : <NaoEncontrado oque="Esta galera" />;
}
