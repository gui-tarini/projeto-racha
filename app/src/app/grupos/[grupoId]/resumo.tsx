import { useLocalSearchParams } from 'expo-router';

import { EstadoDados, LinhaValor, Pagina, Saldo, Secao, Texto, Titulo } from '@/components/mobile';
import { calcularResumoFinanceiro, sugerirAcertos } from '@/domain/financeiro';
import type { Grupo } from '@/domain/modelos';
import { useGrupos } from '@/features/grupos-contexto';

function ResumoGrupo({ grupo }: { grupo: Grupo }) {
  const resumo = calcularResumoFinanceiro(grupo);
  const acertos = sugerirAcertos(grupo);
  const nome = (id: string) => grupo.participantes.find((p) => p.id === id)!.nome;
  return <Pagina><Titulo>{grupo.nome}</Titulo><Texto>Veja os saldos e as sugestões de acerto de todas as sessões do grupo.</Texto>
    {resumo.length === 0 ? <Texto>Cadastre participantes e despesas para acompanhar os saldos.</Texto>
      : resumo.map((item) => <Secao key={item.participanteId} titulo={nome(item.participanteId)}>
        <Saldo participante={nome(item.participanteId)} centavos={item.saldoCentavos} />
        <LinhaValor titulo={`${nome(item.participanteId)} pagou`} centavos={item.pagoCentavos} />
        <LinhaValor titulo={`${nome(item.participanteId)} consumiu`} centavos={item.consumoCentavos} />
      </Secao>)}
    <Secao titulo="Quem paga a quem">
      <Texto>Sugestões calculadas com base nas despesas deste grupo.</Texto>
      <Texto>O aplicativo não executa pagamentos nem registra quitações ao mostrar estas sugestões.</Texto>
      {acertos.length === 0 ? <Texto>Ainda não há acertos pendentes.</Texto>
        : acertos.map((item) => <LinhaValor key={`${item.deParticipanteId}->${item.paraParticipanteId}`}
          titulo={`${nome(item.deParticipanteId)} paga a ${nome(item.paraParticipanteId)}`}
          centavos={item.valorCentavos} />)}
    </Secao>
  </Pagina>;
}

export default function ResumoScreen() {
  const { grupoId } = useLocalSearchParams<{ grupoId: string }>();
  const { grupos, carregando, erro } = useGrupos();
  if (carregando || erro) return <EstadoDados />;
  const grupo = grupos.find((g) => g.id === grupoId);
  return grupo ? <ResumoGrupo grupo={grupo} /> : <Pagina><Texto>Grupo não encontrado.</Texto></Pagina>;
}
