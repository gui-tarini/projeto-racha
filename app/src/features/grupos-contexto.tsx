import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { abrirRepositorio } from '@/data/sqlite';
import type { Grupo } from '@/domain/modelos';
import type { DadosEventoAcerto } from '@/domain/modelos-acertos';

import { GestorGrupos, type EstadoAcertos } from './gestor-grupos';

type Contexto = {
  grupos: readonly Grupo[];
  carregando: boolean;
  salvando: boolean;
  erro: string | null;
  recarregar: () => void;
  criar: (dados: { id: string; nome: string }) => Promise<Grupo>;
  atualizar: (id: string, alterar: (grupo: Grupo) => Grupo) => Promise<Grupo>;
  consultarAcertos: (id: string) => EstadoAcertos;
  registrarAcerto: (id: string, dados: DadosEventoAcerto) => Promise<Grupo>;
};
const ContextoGrupos = createContext<Contexto | null>(null);

export function GruposProvider({ children }: { children: ReactNode }) {
  const gestor = useRef<GestorGrupos | null>(null);
  const ocupado = useRef(false);
  const [grupos, setGrupos] = useState<readonly Grupo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const repositorio = await abrirRepositorio();
        const novoGestor = new GestorGrupos(repositorio);
        await novoGestor.carregar();
        if (ativo) {
          gestor.current = novoGestor;
          setGrupos(novoGestor.listar());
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
      const grupo = await acao(gestor.current);
      setGrupos(gestor.current.listar());
      return grupo;
    } catch (falha) {
      const detalhe = falha instanceof Error ? falha.message : 'Falha desconhecida.';
      throw new Error(`Não foi possível salvar. ${detalhe}`);
    } finally {
      ocupado.current = false;
      setSalvando(false);
    }
  }, [carregando, erro]);

  return <ContextoGrupos.Provider value={{
    grupos, carregando, salvando, erro,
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
  }}>{children}</ContextoGrupos.Provider>;
}

export function useGrupos(): Contexto {
  const contexto = useContext(ContextoGrupos);
  if (!contexto) throw new Error('Contexto de grupos indisponível.');
  return contexto;
}
