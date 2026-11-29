import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { abrirRepositorio } from '@/data/sqlite';
import type { Grupo } from '@/domain/modelos';
import type { DadosEventoAcerto, HistoricosPorGrupo } from '@/domain/modelos-acertos';
import type { NovaDespesa } from '@/domain/despesas';

import { GestorGrupos, type EstadoAcertos } from './gestor-grupos';

type Contexto = {
  grupos: readonly Grupo[];
  historicos: HistoricosPorGrupo;
  carregando: boolean;
  salvando: boolean;
  erro: string | null;
  recarregar: () => void;
  criar: (dados: { id: string; nome: string }) => Promise<Grupo>;
  atualizar: (id: string, alterar: (grupo: Grupo) => Grupo) => Promise<Grupo>;
  consultarAcertos: (id: string) => EstadoAcertos;
  registrarAcerto: (id: string, dados: DadosEventoAcerto) => Promise<Grupo>;
  registrarDespesa: (id: string, dados: NovaDespesa & { cotas: readonly number[] }) => Promise<Grupo>;
};
const ContextoGrupos = createContext<Contexto | null>(null);

export function GruposProvider({ children }: { children: ReactNode }) {
  const gestor = useRef<GestorGrupos | null>(null);
  const ocupado = useRef(false);
  const [{ grupos, historicos }, setDados] = useState<{ grupos: readonly Grupo[]; historicos: HistoricosPorGrupo }>({ grupos: [], historicos: {} });
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const novoGestor = gestor.current ?? new GestorGrupos(await abrirRepositorio());
        await novoGestor.carregar();
        if (ativo) {
          gestor.current = novoGestor;
          setDados({ grupos: novoGestor.listar(), historicos: novoGestor.listarHistoricos() });
        }
      } catch (falha) {
        if (ativo) setErro(falha instanceof Error ? falha.message : 'Não foi possível abrir os dados locais.');
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => { ativo = false; };
  }, [tentativa]);

  const executar = useCallback(async (acao: (gestor: GestorGrupos) => Promise<Grupo>) => {
    if (ocupado.current || !gestor.current || carregando || erro) throw new Error('Aguarde o carregamento ou a operação em andamento.');
    ocupado.current = true;
    setSalvando(true);
    try {
      return await acao(gestor.current);
    } catch (falha) {
      const detalhe = falha instanceof Error ? falha.message : 'Falha desconhecida.';
      throw new Error(`Não foi possível salvar. ${detalhe}`);
    } finally {
      setDados({ grupos: gestor.current.listar(), historicos: gestor.current.listarHistoricos() });
      ocupado.current = false;
      setSalvando(false);
    }
  }, [carregando, erro]);

  return <ContextoGrupos.Provider value={{
    grupos, historicos, carregando, salvando, erro,
    recarregar: () => {
      if (ocupado.current) return;
      setCarregando(true);
      setErro(null);
      setTentativa((valor) => valor + 1);
    },
    criar: (dados) => executar((g) => g.criar(dados)),
    atualizar: (id, alterar) => executar((g) => g.atualizar(id, alterar)),
    consultarAcertos: (id) => {
      if (!gestor.current || carregando || erro) throw new Error('Aguarde o carregamento dos dados locais.');
      return gestor.current.consultarAcertos(id);
    },
    registrarAcerto: (id, dados) => executar((g) => g.registrarAcerto(id, dados)),
    registrarDespesa: (id, dados) => executar((g) => g.registrarDespesa(id, dados)),
  }}>{children}</ContextoGrupos.Provider>;
}

export function useGrupos(): Contexto {
  const contexto = useContext(ContextoGrupos);
  if (!contexto) throw new Error('Contexto de grupos indisponível.');
  return contexto;
}
