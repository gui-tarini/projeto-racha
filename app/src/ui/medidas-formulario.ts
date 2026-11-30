type Retangulo = { x: number; y: number; width: number; height: number };
type Faixa = { y: number; altura: number };

/** O quadro do teclado e o da tela estão nas coordenadas da janela. */
export function sobreposicaoTeclado(tela: Retangulo, teclado: Retangulo): number {
  if (teclado.height <= 0 || teclado.width <= 0 || teclado.x >= tela.x + tela.width
    || teclado.x + teclado.width <= tela.x || teclado.y + teclado.height <= tela.y) return 0;
  return Math.min(tela.height, Math.max(0, tela.y + tela.height - teclado.y));
}

/** Revela o bloco quando cabe. Em espaços menores, prioriza a entrada de texto. */
export function destinoDoFoco(bloco: Faixa, entrada: Faixa, inicio: number, altura: number): number | null {
  if (altura <= 0 || entrada.altura <= 0) return null;
  const alvo = bloco.altura > 0 && bloco.altura <= altura ? bloco : entrada;
  if (alvo.y < inicio || alvo.altura > altura) {
    const topo = Math.max(0, alvo.y);
    return topo === inicio ? null : topo;
  }
  if (alvo.y + alvo.altura > inicio + altura) return alvo.y + alvo.altura - altura;
  return null;
}
