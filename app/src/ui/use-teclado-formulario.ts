import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, type KeyboardMetrics, type ScrollView, type TextInput, type View } from 'react-native';

import { destinoDoFoco, sobreposicaoTeclado } from './medidas-formulario';

export type AlvoCampo = {
  bloco: RefObject<ComponentRef<typeof View> | null>;
  entrada: RefObject<ComponentRef<typeof TextInput> | null>;
};

export const FocoFormulario = createContext<{
  focar: (alvo: AlvoCampo) => void;
  desfocar: (alvo: AlvoCampo) => void;
  reposicionar: (alvo: AlvoCampo) => void;
} | null>(null);

type Ajuste = { aberto: boolean; espaco: number };
const FECHADO: Ajuste = { aberto: false, espaco: 0 };

export function useTecladoFormulario() {
  const area = useRef<ComponentRef<typeof View>>(null);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const campo = useRef<AlvoCampo | null>(null);
  const teclado = useRef<KeyboardMetrics | null>(null);
  const viewport = useRef({ inicio: 0, altura: 0 });
  const agendamento = useRef<{ quadro: number | null; revisao: number }>({ quadro: null, revisao: 0 });
  const ajusteAtual = useRef<Ajuste>(FECHADO);
  const [ajuste, setAjuste] = useState(FECHADO);

  const agendar = useCallback(() => {
    if (Platform.OS === 'web') return;
    const controle = agendamento.current;
    const pedido = ++controle.revisao;
    if (controle.quadro !== null) cancelAnimationFrame(controle.quadro);
    controle.quadro = requestAnimationFrame(() => {
      controle.quadro = null;
      const alvo = campo.current;
      const quadroTeclado = teclado.current;

      function ajustar(proximo: Ajuste) {
        if (pedido !== controle.revisao) return;
        const anterior = ajusteAtual.current;
        if (anterior.aberto !== proximo.aberto || anterior.espaco !== proximo.espaco) {
          ajusteAtual.current = proximo;
          setAjuste(proximo);
          return; // O próximo onLayout mede a área já ajustada.
        }
        if (!alvo || (Platform.OS === 'ios' && !proximo.aberto)) return;
        const scroll = rolagem.current;
        const conteudo = scroll?.getInnerViewRef();
        const bloco = alvo.bloco.current;
        const entrada = alvo.entrada.current;
        if (!scroll || !conteudo || !bloco || !entrada) return;
        bloco.measureLayout(conteudo, (_x, y, _w, altura) => {
          entrada.measureLayout(conteudo, (_ex, ey, _ew, alturaEntrada) => {
            if (pedido !== controle.revisao || campo.current !== alvo) return;
            const visivel = viewport.current;
            const destino = destinoDoFoco({ y, altura }, { y: ey, altura: alturaEntrada }, visivel.inicio, visivel.altura);
            if (destino !== null) scroll.scrollTo({ y: destino, animated: false });
          });
        });
      }

      if (Platform.OS === 'ios' && alvo && quadroTeclado) {
        area.current?.measureInWindow((x, y, width, height) => {
          const { screenX, screenY } = quadroTeclado;
          const espaco = sobreposicaoTeclado({ x, y, width, height }, {
            x: screenX, y: screenY, width: quadroTeclado.width, height: quadroTeclado.height,
          });
          ajustar({ aberto: espaco > 0, espaco });
        });
      } else {
        ajustar({ aberto: Boolean(alvo && quadroTeclado), espaco: 0 });
      }
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const controle = agendamento.current;
    teclado.current = Keyboard.metrics() ?? null;
    const mostrar = ({ endCoordinates }: { endCoordinates: KeyboardMetrics }) => {
      teclado.current = endCoordinates;
      agendar();
    };
    const esconder = () => {
      teclado.current = null;
      agendar();
    };
    const listeners = [
      Keyboard.addListener('keyboardDidShow', mostrar),
      Keyboard.addListener('keyboardDidHide', esconder),
    ];
    if (Platform.OS === 'ios') {
      listeners.push(
        Keyboard.addListener('keyboardWillChangeFrame', mostrar),
        Keyboard.addListener('keyboardDidChangeFrame', mostrar),
        Keyboard.addListener('keyboardWillHide', esconder),
      );
    }
    return () => {
      listeners.forEach((listener) => listener.remove());
      ++controle.revisao;
      if (controle.quadro !== null) cancelAnimationFrame(controle.quadro);
      controle.quadro = null;
    };
  }, [agendar]);

  useEffect(agendar, [ajuste, agendar]);

  const foco = useMemo(() => ({
    focar(alvo: AlvoCampo) {
      campo.current = alvo;
      agendar();
    },
    desfocar(alvo: AlvoCampo) {
      if (campo.current !== alvo) return;
      campo.current = null;
      agendar();
    },
    reposicionar(alvo: AlvoCampo) {
      if (campo.current === alvo) agendar();
    },
  }), [agendar]);

  function atualizarAltura(altura: number) {
    viewport.current.altura = altura;
    agendar();
  }

  function atualizarPosicao(inicio: number) {
    viewport.current.inicio = inicio;
  }

  return { area, rolagem, ajuste, foco, agendar, atualizarAltura, atualizarPosicao };
}
