import { SymbolView, type SymbolViewProps } from 'expo-symbols';

/** Ícones do sistema (SF Symbols no iPhone). Decorativos: o texto ao lado nomeia a ação. */
const ICONES = {
  inicio: { ios: 'house', android: 'home', web: 'home' },
  grupos: { ios: 'square.on.square', android: 'filter_none', web: 'filter_none' },
  acertos: { ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' },
  voltar: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  avancar: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  expandir: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  editar: { ios: 'pencil', android: 'edit', web: 'edit' },
  puxar: { ios: 'arrow.left.and.right', android: 'swap_horiz', web: 'swap_horiz' },
  aguardar: { ios: 'clock', android: 'schedule', web: 'schedule' },
  aprovar: { ios: 'checkmark', android: 'check', web: 'check' },
  recusar: { ios: 'xmark', android: 'close', web: 'close' },
  cancelar: { ios: 'minus.circle', android: 'remove_circle_outline', web: 'remove_circle_outline' },
  receber: { ios: 'tray.and.arrow.down', android: 'move_to_inbox', web: 'move_to_inbox' },
  revisar: { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' },
} satisfies Record<string, SymbolViewProps['name']>;

export type NomeIcone = keyof typeof ICONES;

export function Icone({ nome, cor, tamanho = 24 }: { nome: NomeIcone; cor: string; tamanho?: number }) {
  return <SymbolView name={ICONES[nome]} tintColor={cor} size={tamanho} />;
}
