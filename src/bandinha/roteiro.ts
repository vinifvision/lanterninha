// O roteiro da bandinha: a hora de cada coisa, contada pela música (124 bpm, um passo por tempo), e o lugar de cada músico.
// Só contas, sem tela. Se a música mudar, é aqui que se acerta a sincronia.
export const COMPASSO = (60 / 124) * 4;
export const TEMPO = COMPASSO / 4;
/** A porta abre antes; a marcha começa aqui. */
export const INICIO = 0.95;
/** A última batida da música, com todos juntos. */
export const CHEGADA = INICIO + 10 * COMPASSO;

export const MUSICOS = ['pipoca', 'rolo', 'megafone', 'ingresso', 'copo', 'lanterna'] as const;
export type Musico = (typeof MUSICOS)[number];
/** Compasso, x, y dos pés e tamanho. Medidas do desenho: 390x844 no celular, 1440x900 no computador. */
type Marca = [number, number, number, number];

export const MARCAS: Record<'cel' | 'pc', Record<Musico, Marca[]>> = {
  cel: {
    pipoca: [[-0.3, 195, 606, 110], [0.5, 195, 705, 285], [1.2, 104, 738, 285], [5, 104, 738, 285], [5.7, 62, 655, 236], [6.2, 62, 655, 236], [6.7, 34, 655, 236], [8.5, 34, 655, 236], [9.3, 74, 752, 280]],
    rolo: [[0.45, 195, 606, 110], [1.3, 290, 738, 270], [5, 290, 738, 270], [5.7, 330, 655, 226], [6.2, 330, 655, 226], [6.7, 358, 655, 226], [8.5, 358, 655, 226], [9.3, 262, 712, 250]],
    megafone: [[0.95, 195, 606, 110], [1.8, 197, 694, 262], [6, 197, 694, 262], [6.7, 300, 690, 250], [8.5, 300, 690, 250], [9.3, 322, 752, 280]],
    ingresso: [[1.45, 195, 606, 105], [2.3, 60, 655, 236], [5, 60, 655, 236], [5.7, 102, 738, 275], [6.2, 102, 738, 275], [6.7, 66, 744, 275], [8.5, 66, 744, 275], [9.3, 42, 654, 232]],
    copo: [[1.9, 195, 606, 105], [2.6, 332, 655, 236], [5, 332, 655, 236], [5.7, 290, 738, 275], [6.2, 290, 738, 275], [6.7, 330, 748, 275], [8.5, 330, 748, 275], [9.3, 350, 654, 232]],
    lanterna: [[6.55, 185, 606, 104], [8.2, 150, 716, 280], [10, 142, 712, 272]],
  },
  pc: {
    pipoca: [[-0.3, 720, 660, 130], [0.5, 720, 760, 350], [1.2, 560, 820, 370], [5, 560, 820, 370], [5.7, 450, 730, 310], [6.2, 450, 730, 310], [6.7, 400, 730, 310], [8.5, 400, 730, 310], [9.3, 520, 838, 380]],
    rolo: [[0.45, 720, 660, 130], [1.3, 880, 820, 355], [5, 880, 820, 355], [5.7, 990, 730, 300], [6.2, 990, 730, 300], [6.7, 1040, 730, 300], [8.5, 1040, 730, 300], [9.3, 850, 790, 340]],
    megafone: [[0.95, 720, 660, 130], [1.8, 720, 770, 340], [6, 720, 770, 340], [6.7, 900, 770, 330], [8.5, 900, 770, 330], [9.3, 985, 838, 380]],
    ingresso: [[1.45, 720, 660, 126], [2.3, 400, 740, 320], [5, 400, 740, 320], [5.7, 540, 820, 365], [6.2, 540, 820, 365], [6.7, 500, 820, 365], [8.5, 500, 820, 365], [9.3, 360, 760, 335]],
    copo: [[1.9, 720, 660, 126], [2.6, 1040, 740, 320], [5, 1040, 740, 320], [5.7, 900, 820, 365], [6.2, 900, 820, 365], [6.7, 1010, 825, 365], [8.5, 1010, 825, 365], [9.3, 1130, 760, 335]],
    lanterna: [[6.55, 706, 660, 124], [8.2, 652, 812, 360], [10, 646, 818, 360]],
  },
};

/** Vai de 0 a 1 devagar no começo e no fim. */
export const suave = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const compasso = (t: number) => (t - INICIO) / COMPASSO;

/** Onde o músico está no segundo `t` da música. Antes de ele entrar, null. */
export function onde(k: Musico, t: number, pc: boolean) {
  const marcas = MARCAS[pc ? 'pc' : 'cel'][k], b = compasso(t);
  if (b < marcas[0][0]) return null;
  let i = 0;
  while (i < marcas.length - 1 && b > marcas[i + 1][0]) i++;
  const de = marcas[i], ate = marcas[i + 1];
  const u = ate ? suave((b - de[0]) / (ate[0] - de[0])) : 0;
  const entre = (n: 1 | 2 | 3) => (ate ? de[n] + (ate[n] - de[n]) * u : de[n]);
  let x = entre(1);
  // No meio da música, a fila inteira balança para os lados
  if (b > 2.8 && b < 5) x += (pc ? 26 : 11) * Math.sin(Math.PI * (b - 3)) * suave((b - 2.8) * 5) * suave((5 - b) * 5);
  return { x, y: entre(2), s: entre(3) };
}

export interface Estrela { i: number; /** 1 inteira, 0,5 meia */ v: number; /** segundo em que acende */ t: number }
/** Como a bandinha reage à nota: festa (de "Bom", 3,5, para cima, ou sem nota), mais ou menos (2,5 e 3) ou triste (até 2). */
export type Humor = 'alta' | 'media' | 'baixa';
export const humor = (nota?: number): Humor => (!nota || nota >= 3.5 ? 'alta' : nota >= 2.5 ? 'media' : 'baixa');
/** O som de cada reação e quantos segundos ela dura até aparecer o "Continuar". */
export const REACAO: Record<Humor, { som: string; dura: number }> = {
  alta: { som: 'fim', dura: 2.4 }, media: { som: 'fim_media', dura: 2.5 }, baixa: { som: 'fim_baixa', dura: 3.3 },
};
/** As notas do trombone triste ("uón, uón, uón, uóóón"), em segundos da reação. */
export const TROMBONE = [0.05, 0.5, 0.95, 1.4];

/** As estrelas entram depois da música, uma por tempo. Sem nota (só "Já vi"), vai direto ao acorde final. */
export function partitura(nota?: number) {
  const primeira = CHEGADA + 2 * TEMPO;
  const cheias = Math.floor(nota ?? 0), meia = (nota ?? 0) % 1 > 0;
  const estrelas: Estrela[] = Array.from({ length: cheias }, (_, i) => ({ i, v: 1, t: primeira + i * TEMPO }));
  if (meia) estrelas.push({ i: cheias, v: 0.5, t: primeira + cheias * TEMPO });
  const fim = primeira + estrelas.length * TEMPO + 0.3;
  const sons = [
    { name: 'porta', at: 0 }, { name: 'banda', at: 0.04 },
    ...estrelas.map((e) => ({ name: e.v === 1 ? `est${e.i}` : 'meia', at: 0.04 + e.t })),
    { name: REACAO[humor(nota)].som, at: 0.04 + fim },
  ];
  return { estrelas, fim, sons };
}
