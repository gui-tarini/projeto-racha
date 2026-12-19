import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const raiz = fileURLToPath(new URL('../../src/', import.meta.url));

/** Executa os componentes e handlers reais, substituindo somente APIs nativas e
 * hooks de renderização. Não é um simulador nativo nem valida layout/VoiceOver. */
export function componentes({ grupos, quemSou, criarId, plataforma = 'ios', parametros = {}, agora = '2032-06-15T22:00:00Z' }) {
  const navegacoes = [];
  const mensagens = [];
  const anuncios = [];
  const teclado = [];
  const eventosTeclado = new Map();
  const quadros = new Map();
  let proximoQuadro = 0;
  const cache = new Map();
  const fibras = new Map();
  let atual;
  let efeitos = [];
  let sujo = false;
  let raizAtual;
  let arvore;
  let vistas;
  const iguais = (a, b) => a && b && a.length === b.length && a.every((valor, i) => Object.is(valor, b[i]));
  const slot = (inicial) => {
    const indice = atual.indice++;
    if (!(indice in atual.slots)) atual.slots[indice] = inicial();
    return atual.slots[indice];
  };
  const hooks = {
    createContext: (valor) => {
      const contexto = { valor };
      return { contexto, Provider: { contexto } };
    },
    useContext: ({ contexto }) => contexto.valor,
    useState: (inicial) => {
      const estado = slot(() => ({ valor: typeof inicial === 'function' ? inicial() : inicial }));
      return [estado.valor, (valor) => {
        const proximo = typeof valor === 'function' ? valor(estado.valor) : valor;
        if (!Object.is(proximo, estado.valor)) { estado.valor = proximo; sujo = true; }
      }];
    },
    useRef: (inicial) => slot(() => ({ current: inicial })),
    useMemo: (calcular, deps) => {
      const memo = slot(() => ({}));
      if (!iguais(memo.deps, deps)) { memo.valor = calcular(); memo.deps = deps; }
      return memo.valor;
    },
    useCallback: (callback, deps) => hooks.useMemo(() => callback, deps),
    useEffect: (acao, deps) => {
      const efeito = slot(() => ({}));
      if (!iguais(efeito.deps, deps)) {
        efeito.deps = deps;
        efeitos.push(() => { efeito.limpar?.(); efeito.limpar = acao(); });
      }
    },
  };
  const animacao = { duration: () => animacao, easing: () => animacao, reduceMotion: () => animacao };
  const nativo = {
    View: 'View', Text: 'Text', Pressable: 'Pressable', TextInput: 'TextInput', Image: 'Image', Modal: 'Modal',
    ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', ActivityIndicator: 'ActivityIndicator',
    StyleSheet: { create: (v) => v, hairlineWidth: 1 }, Platform: { OS: plataforma, select: (v) => v[plataforma] ?? v.native ?? v.default },
    Keyboard: {
      dismiss: () => teclado.push('dispensado'),
      metrics: () => null,
      addListener: (evento, callback) => {
        const ouvintes = eventosTeclado.get(evento) ?? new Set();
        ouvintes.add(callback);
        eventosTeclado.set(evento, ouvintes);
        return { remove: () => ouvintes.delete(callback) };
      },
    },
    AccessibilityInfo: { announceForAccessibility: (v) => anuncios.push(v) },
    Share: { share: async (v) => { mensagens.push(v.message); } },
  };
  const router = {
    push: (...args) => navegacoes.push(['push', ...args]), replace: (...args) => navegacoes.push(['replace', ...args]),
    dismissTo: (...args) => navegacoes.push(['dismissTo', ...args]),
    back: () => navegacoes.push(['back']), canGoBack: () => true,
  };
  class Relogio extends Date {
    constructor(...args) { super(...(args.length ? args : [agora])); }
    static now() { return new Date(agora).getTime(); }
  }
  function carregar(caminho) {
    const arquivo = ['.tsx', '.ts', ''].map((fim) => caminho + fim).find(existsSync);
    if (!arquivo) throw new Error(`Módulo de teste não encontrado: ${caminho}`);
    if (cache.has(arquivo)) return cache.get(arquivo).exports;
    const mod = { exports: {} };
    cache.set(arquivo, mod);
    const codigo = ts.transpileModule(readFileSync(arquivo, 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    runInNewContext(codigo, {
      exports: mod.exports, module: mod, Date: Relogio, Error, TypeError, RangeError,
      requestAnimationFrame: (callback) => { quadros.set(++proximoQuadro, callback); return proximoQuadro; },
      cancelAnimationFrame: (id) => quadros.delete(id),
      require: (nome) => {
      if (nome === 'react') return hooks;
      if (nome === 'react-native') return nativo;
      if (nome === 'react-native-safe-area-context') return { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView' };
      if (nome === 'expo-router') return { router, useLocalSearchParams: () => parametros };
      if (nome === 'expo-router/react-navigation') return { useHeaderHeight: () => 0 };
      if (nome === 'expo-symbols') return { SymbolView: 'SymbolView' };
      if (nome === 'react-native-reanimated') return {
        __esModule: true, default: { View: 'Animated.View' }, useReducedMotion: () => false,
        Easing: { out: () => null, cubic: null }, FadeIn: animacao, FadeOut: animacao, LinearTransition: animacao, ReduceMotion: { System: 'system' },
      };
      if (nome === '@/features/grupos-contexto') return { useGrupos: () => grupos() };
      if (nome === '@/features/identificadores' && criarId) return { criarId };
      if (nome === '@/features/quem-sou-contexto') return { useQuemSou: () => quemSou() };
      if (nome.endsWith('.png')) return nome;
      if (nome.startsWith('@/')) return carregar(resolve(raiz, nome.slice(2)));
      if (nome.startsWith('.')) return carregar(resolve(dirname(arquivo), nome));
      return require(nome);
    } });
    return mod.exports;
  }
  function visitar(elemento, caminho) {
    if (elemento === null || elemento === undefined || typeof elemento === 'boolean') return null;
    if (Array.isArray(elemento)) return elemento.map((e, i) => visitar(e, `${caminho}/${e?.key ?? i}`));
    if (typeof elemento !== 'object') return elemento;
    if (elemento.type?.contexto) {
      const contexto = elemento.type.contexto;
      const anterior = contexto.valor;
      contexto.valor = elemento.props.value;
      try { return visitar(elemento.props.children, caminho); }
      finally { contexto.valor = anterior; }
    }
    if (typeof elemento.type === 'function') {
      const chave = `${caminho}/${elemento.key ?? elemento.type.name}`;
      vistas.add(chave);
      const fibra = fibras.get(chave) ?? { slots: [] };
      fibras.set(chave, fibra);
      const anterior = atual;
      atual = fibra;
      fibra.indice = 0;
      const filho = elemento.type(elemento.props);
      atual = anterior;
      return visitar(filho, chave);
    }
    if (typeof elemento.type === 'symbol') return visitar(elemento.props.children, caminho);
    return { type: elemento.type, props: { ...elemento.props, children: visitar(elemento.props.children, `${caminho}/filhos`) } };
  }
  function renderizar() {
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      sujo = false;
      vistas = new Set();
      efeitos = [];
      arvore = visitar(raizAtual, 'raiz');
      for (const [chave, fibra] of fibras) if (!vistas.has(chave)) {
        fibra.slots.forEach((s) => s.limpar?.()); fibras.delete(chave);
      }
      efeitos.forEach((efeito) => efeito());
      if (!sujo) return arvore;
    }
    throw new Error('O componente não estabilizou no teste.');
  }
  const todos = (no = arvore) => Array.isArray(no) ? no.flatMap((v) => todos(v))
    : no && typeof no === 'object' ? [no, ...todos(no.props.children)] : [];
  const texto = (no = arvore) => Array.isArray(no) ? no.map((v) => texto(v)).join(' ')
    : no && typeof no === 'object' ? texto(no.props.children) : no === null || no === undefined ? '' : String(no);
  return {
    navegacoes, mensagens, anuncios, teclado, renderizar, todos, texto,
    emitirTeclado: (evento, dados = {}) => eventosTeclado.get(evento)?.forEach((callback) => callback(dados)),
    ouvintesTeclado: () => [...eventosTeclado.values()].reduce((total, ouvintes) => total + ouvintes.size, 0),
    avancarQuadro: () => {
      const callbacks = [...quadros.values()];
      quadros.clear();
      callbacks.forEach((callback) => callback());
      renderizar();
    },
    desmontar: () => { raizAtual = null; renderizar(); },
    abrir: (arquivo, props = {}) => {
      const componente = carregar(resolve(raiz, arquivo));
      raizAtual = { type: componente.default ?? componente[props.exportado], props };
      return renderizar();
    },
    botao: (rotulo) => {
      const botao = todos().find((no) => ['button', 'tab', 'radio'].includes(no.props.accessibilityRole)
        && (no.props.accessibilityLabel === rotulo || texto(no) === rotulo));
      if (!botao) throw new Error(`Ação não encontrada: ${rotulo}`);
      return botao;
    },
    campo: () => todos().find((no) => no.type === 'TextInput'),
  };
}
