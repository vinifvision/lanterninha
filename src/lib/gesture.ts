// Contas dos gestos de deslizar, sem tela: quem decide a direção do toque e como o cartão "Fulano amou" troca de filme.

/** Quanto o dedo anda (px) antes de dar para saber a direção. */
const SLOP = 6;

/** Para onde o toque começou a ir? "pull" = para baixo (puxar para recarregar);
 *  "other" = para o lado ou para cima (a rolagem normal cuida); "wait" = ainda não dá para saber. */
export function swipeDir(dx: number, dy: number): 'wait' | 'pull' | 'other' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return 'wait';
  return dy > Math.abs(dx) ? 'pull' : 'other';
}

/** 1 até `from`, cai suave até 0 em `to`. */
const fade = (v: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return 1 - t * t * (3 - 2 * t);
};

export interface HeroMotion {
  /** x = deslocamento em larguras do cartão; s = tamanho; o = opacidade */
  poster: { x: number; s: number; o: number };
  text: { x: number; o: number };
  /** Opacidade do fundo. Os fundos ficam empilhados: o próximo aparece por cima do atual, que não apaga. */
  bg: number;
}

/** Como um filme aparece no cartão, pela distância dele até o centro: 0 = na frente, 1 = o próximo, -1 = o anterior.
 *  O que entra vem da direita; o que sai recua pouco, para não ser cortado pela borda. Os textos trocam antes do pôster.
 *  calm ("reduzir movimento"): nada anda, só esmaece. */
export function heroMotion(d: number, calm = false): HeroMotion {
  const v = Math.min(1, Math.abs(d));
  const side = d < 0 ? -v : v;
  const next = d > 0;
  return {
    poster: {
      x: calm ? 0 : side * (next ? 0.45 : 0.1),
      s: calm ? 1 : 1 - 0.08 * v,
      o: next ? fade(v, 0.2, 0.9) : fade(v, 0.1, 0.7),
    },
    text: {
      x: calm ? 0 : side * (next ? 0.28 : 0.16),
      o: next ? fade(v, 0.08, 0.55) : fade(v, 0.05, 0.5),
    },
    bg: next ? fade(v, 0.1, 0.9) : 1,
  };
}
