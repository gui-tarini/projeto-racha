import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type KeyboardMetrics, type ScrollView, type TextInput, type View } from 'react-native';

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
  const quadro = useRef<number | null>(null);
  const ajusteAtual = useRef<Ajuste>(FECHADO);
  const [ajuste, setAjuste] = useState(FECHADO);

  const agendar = useCallback(() => {
    if (Platform.OS === 'web' || quadro.current !== null) return;

    function ajustar(aberto: boolean, espaco: number) {
      const anterior = ajusteAtual.current;
      if (anterior.aberto !== aberto || anterior.espaco !== espaco) {
        const proximo = { aberto, espaco };
        ajusteAtual.current = proximo;
        setAjuste(proximo);
      }
    }

    function conferir() {
      const alvo = campo.current;
      const quadroTeclado = teclado.current;
      if (!alvo || !quadroTeclado) {
        ajustar(false, 0);
        return true;
      }

      const ios = Platform.OS === 'ios';
      const limites = ios ? area.current?.getBoundingClientRect() : null;
      if (ios && !limites?.height) return false;
      const { screenX, screenY, width, height } = quadroTeclado;
      const retanguloTeclado = { x: screenX, y: screenY, width, height };
      const espaco = limites ? sobreposicaoTeclado(limites, retanguloTeclado) : 0;
      ajustar(!ios || espaco > 0, espaco);
      if (ios && espaco === 0) return true;

      const scroll = rolagem.current;
      const nativo = scroll?.getNativeScrollRef();
      const viewport = nativo?.getBoundingClientRect();
      const bloco = alvo.bloco.current?.getBoundingClientRect();
      const entrada = alvo.entrada.current?.getBoundingClientRect();
      if (!scroll || !nativo || !viewport?.height || !bloco?.height || !entrada?.height) return false;

      // O quadro final do teclado pode chegar antes do layout que encurta a ScrollView.
      const coberto = ios ? sobreposicaoTeclado(viewport, retanguloTeclado) : 0;
      const inicio = nativo.scrollTop;
      const origem = viewport.y - inicio;
      const destino = destinoDoFoco(
        { y: bloco.y - origem, altura: bloco.height }, { y: entrada.y - origem, altura: entrada.height },
        inicio, viewport.height - coberto,
      );
      if (destino === null || Math.abs(destino - inicio) < 0.5) return true;
      // No fim da lista, espere o novo layout dar espaço para chegar ao destino.
      if (coberto > 0 && destino > nativo.scrollHeight - viewport.height) return false;
      scroll.scrollTo({ y: destino, animated: false });
      return true;
    }

    function verificar(tentativas: number) {
      quadro.current = requestAnimationFrame(() => {
        quadro.current = null;
        if (!conferir() && tentativas > 0) verificar(tentativas - 1);
      });
    }

    // O autoFocus pode chegar antes de o campo ter uma medição nativa.
    verificar(2);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    teclado.current = Keyboard.metrics() ?? null;
    const ios = Platform.OS === 'ios';
    let recebeuPrevisao = false;
    const prever = ({ endCoordinates }: KeyboardEvent) => {
      recebeuPrevisao = true;
      teclado.current = endCoordinates;
      agendar();
    };
    const preverFechamento = () => {
      recebeuPrevisao = true;
      teclado.current = null;
      agendar();
    };
    // No iOS, um Did atrasado pode pertencer à transição anterior. Use-o para reler o layout.
    const concluir = (medidas: KeyboardMetrics | null) => {
      if (!recebeuPrevisao) teclado.current = medidas;
      agendar();
    };
    const listeners = [
      Keyboard.addListener('keyboardDidShow', (evento) => concluir(evento.endCoordinates)),
      Keyboard.addListener('keyboardDidHide', () => concluir(null)),
    ];
    if (ios) {
      listeners.push(
        Keyboard.addListener('keyboardWillShow', prever),
        Keyboard.addListener('keyboardWillChangeFrame', prever),
        Keyboard.addListener('keyboardDidChangeFrame', (evento) => concluir(evento.endCoordinates)),
        Keyboard.addListener('keyboardWillHide', preverFechamento),
      );
    }
    agendar();
    return () => {
      listeners.forEach((listener) => listener.remove());
      if (quadro.current !== null) cancelAnimationFrame(quadro.current);
      quadro.current = null;
    };
  }, [agendar]);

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

  return { area, rolagem, ajuste, foco, agendar };
}
