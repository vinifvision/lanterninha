// O desenho da bandinha, quadro a quadro, num canvas só. A imagem segue o relógio do som (som.score), nunca um cronômetro solto.
// Para não travar em aparelho fraco, a cena se mede: se os quadros demoram, ela baixa a resolução e joga menos pipoca.
import { CHEGADA, compasso, humor, INICIO, MUSICOS, onde, partitura, REACAO, suave, TEMPO, TROMBONE, type Humor, type Musico } from './roteiro';
import { som } from './som';

const IMGS = import.meta.glob<string>('./img/*.webp', { eager: true, query: '?url', import: 'default' });
export const imagem = (nome: string) => IMGS[`./img/${nome}.webp`];

/** Nitidez máxima e quanta pipoca, do aparelho bom ao fraco. */
const NIVEIS = [{ nitidez: 2, pipoca: 1 }, { nitidez: 1.4, pipoca: 0.6 }, { nitidez: 1, pipoca: 0.35 }];
/** Um quadro que passa disto (em ms), na média, é sinal de aparelho sofrendo. */
const LENTO = 27;
const PRONTAS = new Map<string, Promise<HTMLImageElement | null>>();
const baixa = (url: string) => {
  let p = PRONTAS.get(url);
  if (!p) {
    p = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });
    PRONTAS.set(url, p);
  }
  return p;
};
/** A folha das caras: uma coluna por músico (na ordem de MUSICOS) e uma linha por reação. */
const CARAS: Record<Humor, number> = { baixa: 0, media: 1, alta: 2 };
const GRAOS = [0, 1, 2, 3, 4].map((i) => `grao${i}`);
/** Baixa tudo antes da hora (a pessoa ainda está nos detalhes da nota). Com o som desligado, os sons não baixam. */
export function prepara(pc: boolean) {
  for (const n of [...MUSICOS, ...GRAOS, 'reacoes', 'porta', pc ? 'pc-fechado' : 'cel-fechado', pc ? 'pc-aberto' : 'cel-aberto']) void baixa(imagem(n));
  som.preload();
}

interface Pipoca { x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; g: number; chao: number; parada: boolean }
export interface Pecas { palco: HTMLElement; luz: HTMLElement; folhas: HTMLElement[]; digitos: HTMLElement[]; titulo: HTMLElement; tela: HTMLCanvasElement; cartazes: HTMLElement[] }
interface Opcoes { pc: boolean; nota?: number; poster?: string; filme: string; /** A porta abriu: a festa começou de verdade */ aoAbrir: () => void; aoChegar: () => void; aoFalhar: () => void }

export class Cena {
  private img: Partial<Record<string, HTMLImageElement>> = {};
  private estandarte: HTMLCanvasElement | null = null;
  private pipocas: Pipoca[] = [];
  private solos: Partial<Record<Musico, number>> = {};
  private plano;
  private humor: Humor;
  private zero = 0;
  private antes = 0;
  private raf = 0;
  private espera = 0;
  private para: () => void = () => {};
  private fase: 'porta' | 'abrindo' | 'toca' | 'fim' = 'porta';
  private fora = false;
  private batida = 0;
  private toques = 0;
  private soltas = new Set<string>();
  private nivel: number;
  private ritmo: number[] = [];
  private mexeu = 0;
  private estrela = typeof Path2D === 'function' ? new Path2D('M0-9.2l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L0 5.2-5.7 8.3l1.2-6.4L-9.2-2.5l6.4-.8z') : null;
  private W: number;
  private H: number;
  /** Tamanho das coisas miúdas: no computador, um pouco maiores */
  private e: number;
  escala = 1;

  constructor(private p: Pecas, private o: Opcoes) {
    this.W = o.pc ? 1440 : 390; this.H = o.pc ? 900 : 844; this.e = o.pc ? 1.35 : 1;
    this.plano = partitura(o.nota); this.humor = humor(o.nota);
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    this.nivel = mem <= 3 || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0;
    document.addEventListener('visibilitychange', this.sumiu);
    this.fechada();
  }

  destroi() {
    this.fora = true;
    cancelAnimationFrame(this.raf); clearTimeout(this.espera);
    document.removeEventListener('visibilitychange', this.sumiu);
    this.para(); som.stop();
    PRONTAS.clear(); this.img = {}; this.estandarte = null; this.pipocas = []; // devolve a memória das imagens
  }

  // ---------- a porta
  private fechada() { this.p.palco.style.transform = 'scale(1.1)'; this.p.luz.style.opacity = '.04'; this.portas(0); }
  private portas(g: number) { for (const f of this.p.folhas) f.style.transform = `rotateY(${g.toFixed(2)}deg)`; }

  /** Uma batida na porta. Na terceira, ela abre. Devolve quantas já foram. */
  bate(): number {
    if (this.fase !== 'porta') return this.toques;
    this.batida = performance.now();
    void som.play(`toc${this.toques}`);
    this.toques++;
    if (this.toques === 3) { this.fase = 'abrindo'; this.espera = window.setTimeout(() => void this.comeca(), 1000); }
    cancelAnimationFrame(this.raf);
    this.treme();
    return this.toques;
  }
  /** A porta estremece e a luz de dentro escapa pela fresta. Na segunda batida, alguém responde. */
  private treme = () => {
    const u = (performance.now() - this.batida) / 420, n = this.toques;
    const v = Math.exp(-5 * u) * Math.sin(34 * u), responde = n > 1 ? Math.exp(-((u - 1.25) ** 2) * 9) : 0;
    this.p.palco.style.transform = `scale(${1.1 + 0.012 * v}) translateX(${v * 2}px)`;
    this.portas(n * 1.3 * Math.exp(-2 * u) + Math.abs(v) * 3 + responde * 2.6);
    this.p.luz.style.opacity = String(Math.min(0.5, 0.05 * n + 0.14 * Math.exp(-3 * u) + responde * 0.12));
    if (u < 2.4) this.raf = requestAnimationFrame(this.treme);
  };

  private async carrega() {
    const nomes = [...MUSICOS, ...GRAOS, 'reacoes'];
    const [poster, ...resto] = await Promise.all([this.o.poster ? baixa(this.o.poster) : null, ...nomes.map((n) => baixa(imagem(n)))]);
    nomes.forEach((n, i) => { this.img[n] = resto[i] ?? undefined; });
    this.estandarte = this.pinta(poster);
    return MUSICOS.every((k) => this.img[k]);
  }
  private async comeca() {
    // Internet ruim: em vez de prender a pessoa numa porta, segue para a Nota pronta
    const ok = await Promise.race([this.carrega(), new Promise<boolean>((r) => { window.setTimeout(() => r(false), 9000); })]);
    if (this.fora) return;
    if (!ok) { this.o.aoFalhar(); return; }
    this.o.aoAbrir();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.chega(true); return; }
    await this.toca(() => 0);
    if (this.fora) return;
    if (document.hidden) { this.chega(true, false); return; }
    cancelAnimationFrame(this.raf);
    this.fase = 'toca'; this.antes = 0;
    this.passo();
  }
  private async toca(desde: () => number) {
    const s = await som.score(this.plano.sons, desde);
    if (this.fora) { s.stop(); return; }
    this.zero = s.zero; this.para = s.stop;
  }
  /** A pessoa ligou o som no meio da cena: a música entra no ponto em que a imagem está. */
  async ligouSom() {
    if (this.fase !== 'toca') return;
    this.para();
    await this.toca(() => this.agora());
  }
  private agora() { return (performance.now() - this.zero) / 1000; }
  private sumiu = () => { if (document.hidden && this.fase === 'toca') this.chega(true, false); };

  /** O botão "Pular". Com a porta ainda abrindo, as imagens podem não ter chegado: sai da cena. */
  pular() { if (this.fase === 'toca') this.chega(); else this.o.aoFalhar(); }

  /** Vai direto para o final. Quem pulou ainda vê a reação à nota; com `parado` (menos movimento, ou o app saiu da frente), só a última pose. */
  private chega(parado = false, comSom = true) {
    if (this.fase === 'fim') return;
    this.para();
    this.soltas = new Set(this.plano.estrelas.map((s) => `e${s.i}`));
    if (parado) { for (const r of ['r1', 'r2', 'r3']) this.soltas.add(r); this.pousadas(); }
    const { som: nome, dura } = REACAO[this.humor];
    if (comSom) void som.play(nome);
    this.zero = performance.now() - (this.plano.fim + (parado ? dura + 2 : 0)) * 1000;
    this.fim();
    cancelAnimationFrame(this.raf); this.antes = 0;
    this.passo();
  }
  private fim() { this.fase = 'fim'; this.mexeu = performance.now(); this.o.aoChegar(); }

  /** No final, tocar num músico faz ele tocar. */
  solo(k: Musico) {
    void som.play(`so_${k}`);
    this.solos[k] = this.mexeu = performance.now();
    if (k === 'pipoca') this.estoura(9, 0.7);
    cancelAnimationFrame(this.raf); this.antes = 0;
    this.passo();
  }

  // ---------- pipoca
  private estoura(n: number, forca: number) {
    const b = onde('pipoca', CHEGADA + 9, this.o.pc)!, e = this.e, q = Math.ceil(n * NIVEIS[this.nivel].pipoca);
    for (let i = 0; i < q; i++) this.nova(b.x + (Math.random() - 0.5) * 70 * e, b.y - b.s * 0.72, (Math.random() - 0.5) * 420 * forca * e, -(300 + Math.random() * 520) * forca * e, 12);
    for (let i = 0; i < Math.min(4, n / 3); i++) void som.play(`pop${i}`, 0.8);
  }
  private chove(n: number) {
    for (let i = 0; i < n * NIVEIS[this.nivel].pipoca; i++) this.nova(Math.random() * this.W, -20 - Math.random() * 620, (Math.random() - 0.5) * 40, 120 + Math.random() * 120, 7);
  }
  private nova(x: number, y: number, vx: number, vy: number, giro: number) {
    this.pipocas.push({ x, y, vx, vy, a: Math.random() * 6, va: (Math.random() - 0.5) * giro, r: (14 + Math.random() * 10) * this.e, g: this.pipocas.length % 5, chao: this.H - 14 * this.e - Math.random() * 150 * this.e, parada: false });
  }
  /** O chão já com pipoca, para quem pulou. */
  private pousadas() {
    this.pipocas = [];
    const quanta = (this.o.pc ? 90 : 42) * { alta: 1, media: 0.4, baixa: 0.15 }[this.humor];
    for (let i = 0; i < quanta; i++) { this.nova(Math.random() * this.W, 0, 0, 0, 0); const p = this.pipocas[i]; p.y = p.chao; p.parada = true; }
  }

  // ---------- um quadro
  private passo = () => {
    const agora = performance.now(), ms = this.antes ? agora - this.antes : 0;
    this.antes = agora;
    this.mede(ms);
    this.desenha(this.agora(), Math.min(0.05, ms / 1000));
    // Acabou e nada se mexe: para de desenhar e não gasta bateria
    if (this.fase === 'fim' && agora - this.mexeu > 6000 && this.pipocas.every((p) => p.parada)) return;
    this.raf = requestAnimationFrame(this.passo);
  };
  private mede(ms: number) {
    if (!ms || ms > 250 || this.nivel === NIVEIS.length - 1) return; // 250: a pessoa saiu e voltou, não é lentidão
    this.ritmo.push(ms);
    if (this.ritmo.length < 30) return;
    const media = this.ritmo.reduce((a, b) => a + b, 0) / this.ritmo.length;
    this.ritmo = [];
    if (media > LENTO) this.nivel++;
  }

  private desenha(t: number, dt: number) {
    const { palco, luz, tela, titulo, digitos, cartazes } = this.p, { W, H } = this, pc = this.o.pc;
    const c = tela.getContext('2d');
    if (!c) return;
    const z = Math.min(NIVEIS[this.nivel].nitidez, Math.max(1, (window.devicePixelRatio || 1) * this.escala));
    if (tela.width !== Math.round(W * z)) { tela.width = Math.round(W * z); tela.height = Math.round(H * z); }
    c.setTransform(z, 0, 0, z, 0, 0);
    c.clearRect(0, 0, W, H);
    if (t < 0) return;
    const b = compasso(t), depois = t - this.plano.fim;

    // Porta, luz, câmera e letreiro
    const aberta = suave((t - 0.08) / 0.75);
    const pulso = b > 0 && t < CHEGADA ? Math.exp(-6 * (((t - INICIO) / TEMPO) % 1)) : 0;
    if (t < 2.5 || this.fase === 'fim') { this.portas(104 * aberta); luz.style.opacity = String(aberta); for (const k of cartazes) k.style.opacity = String(0.3 + 0.6 * aberta); }
    palco.style.transform = `scale(${(1.1 - 0.1 * suave(t / 1.9) + 0.004 * pulso).toFixed(4)})`;
    digitos.forEach((d, i) => { if (b >= i / 2 - 0.01 && !d.classList.contains('on')) d.classList.add('on'); });
    if (depois > 0.1) titulo.classList.add('on');

    // As batidas das estrelas e a reação à nota
    for (const s of this.plano.estrelas) if (t >= s.t) this.solta(`e${s.i}`, () => this.estoura(s.v === 1 ? 7 : 3, 0.62 + 0.08 * s.i));
    if (this.humor === 'alta') {
      if (depois > 0.48) this.solta('r1', () => this.estoura(16, 0.9));
      if (depois > 0.84) this.solta('r2', () => { this.estoura(pc ? 46 : 30, 1.15); this.chove(pc ? 120 : 54); });
      if (depois > 1.5 && this.o.nota === 5) this.solta('r3', () => this.chove(pc ? 120 : 54)); // nota 5: chuva em dobro
    } else if (this.humor === 'media') {
      if (depois > 1.62) this.solta('r1', () => this.estoura(6, 0.55));
    } else if (depois > 1.5) this.solta('r1', () => this.estoura(1, 0.75)); // uma pipoca só, sozinha
    if (depois > REACAO[this.humor].dura && this.fase === 'toca') this.fim();

    // Os músicos, do fundo para a frente
    const gente = MUSICOS.flatMap((k) => { const o = onde(k, t, pc); return o ? [{ k, ...o }] : []; }).sort((a, z2) => a.y - z2.y);
    let mastro: { x: number; y: number } | null = null;
    for (const g of gente) {
      let q = Math.floor((((t - INICIO) / (2 * TEMPO)) * 12 % 12 + 12) % 12), pulo = 0, respira = 1, gira = 0, cara = false;
      if (t >= CHEGADA) {
        q = 0;
        for (const s of this.plano.estrelas) { const u = (t - s.t) / 0.34; if (u > 0 && u < 1) pulo = Math.max(pulo, 15 * Math.sin(Math.PI * u) * s.v); }
        if (this.humor === 'alta') {
          for (const [quando, alto, dura] of [[0.48, 20, 0.3], [0.84, 44, 0.5], [1.4, 24, 0.36], [1.8, 18, 0.34]]) { const u = (depois - quando) / dura; if (u > 0 && u < 1) pulo = Math.max(pulo, alto * Math.sin(Math.PI * u)); }
          cara = depois > 0.46 && depois < 2.6;
        } else if (this.humor === 'media') {
          // "É... mais ou menos": balança de um lado para o outro e para
          cara = depois > 0.04;
          if (depois > 0 && depois < 1.74) gira = 0.075 * Math.sin((depois / 1.16) * 2 * Math.PI) * suave((1.74 - depois) * 4);
        } else {
          // A cada "uón" do trombone, todo mundo murcha mais um pouco
          cara = depois > 0.04;
          for (const n of TROMBONE) respira -= 0.026 * suave((depois - n) / 0.22);
          gira = 0.03 * Math.sin(depois * 2.1 + g.x) * suave(depois - 1.4);
        }
        if (depois > 1.5) respira += 0.008 * Math.sin(t * 3.2 + g.x);
      }
      const us = this.solos[g.k] ? (performance.now() - this.solos[g.k]!) / 1000 : 9;
      if (us < 1.1) { cara = false; gira = 0; q = Math.floor((us / (2 * TEMPO)) * 24) % 12; pulo = Math.max(pulo, 16 * Math.abs(Math.sin((us * Math.PI) / 0.36)) * (1 - us / 1.1)); }
      const S = g.s, y = g.y - pulo * (pc ? 1.3 : 1);
      c.fillStyle = 'rgba(20,4,6,.42)';
      c.beginPath(); c.ellipse(g.x, g.y - S * 0.006, S * 0.19 * (1 - pulo / 130), S * 0.03, 0, 0, 7); c.fill();
      c.save(); c.translate(g.x, g.y); c.rotate(gira); c.translate(-g.x, -g.y);
      const im = this.img[g.k], caras = this.img.reacoes;
      if (cara && caras) { const fw = caras.naturalWidth / MUSICOS.length, fh = caras.naturalHeight / 3; c.drawImage(caras, MUSICOS.indexOf(g.k) * fw, CARAS[this.humor] * fh, fw, fh, g.x - S * 0.4, y - S * 0.9 * respira, S * 0.8, S * respira); }
      else if (im) { const fw = im.naturalWidth / 6, fh = im.naturalHeight / 2; c.drawImage(im, (q % 6) * fw, Math.floor(q / 6) * fh, fw, fh, g.x - S * 0.4, y - S * 0.9 * respira, S * 0.8, S * respira); }
      // O estandarte vem depois da lanterna: a haste que ela segura passa por trás do pôster
      if (g.k === 'lanterna') {
        const cai = this.humor === 'baixa' ? 0.08 * suave((depois - 1.4) / 1.1) : 0;
        // Quando ela murcha, o pôster desce junto, para a haste não se soltar dele
        mastro = this.mastro(c, g.x + S * 0.207, y + S * 0.74 * (1 - respira), S, t < CHEGADA ? -Math.sin((2 * Math.PI * q) / 12) * 0.05 : cai);
      }
      c.restore();
    }
    if (mastro && this.o.nota) this.estrelas(c, t, mastro);
    this.graos(c, dt);
  }
  private solta(id: string, fn: () => void) { if (!this.soltas.has(id)) { this.soltas.add(id); fn(); } }

  /** O estandarte com o pôster é pintado uma vez só: sombra e moldura custam caro para refazer a cada quadro. */
  private pinta(poster: HTMLImageElement | null) {
    const k = 2, w = this.o.pc ? 206 : 172, h = w * 1.5, m = 34, cv = document.createElement('canvas');
    cv.width = (w + 2 * m) * k; cv.height = (h + 3 * m + 20) * k;
    const c = cv.getContext('2d');
    if (!c) return null;
    c.scale(k, k);
    const x = m, y = m, meio = m + w / 2;
    // Só a ponta de cima da haste: a de baixo já vem no desenho da lanterna
    c.lineCap = 'round';
    for (const [cor, grosso, dx] of [['#c98a24', 7, 0], ['#ffdc8c', 2, -1.5]] as const) { c.strokeStyle = cor; c.lineWidth = grosso; c.beginPath(); c.moveTo(meio + dx, y + h / 2); c.lineTo(meio + dx, y - 12); c.stroke(); }
    c.shadowColor = 'rgba(30,6,4,.55)'; c.shadowBlur = 24 * k; c.shadowOffsetY = 10 * k;
    c.fillStyle = '#f0b546'; caixa(c, x - 5, y - 5, w + 10, h + 10, 9); c.fill();
    c.shadowColor = 'transparent';
    c.save(); caixa(c, x, y, w, h, 5); c.clip();
    if (poster) c.drawImage(poster, x, y, w, h);
    else {
      // Filme sem pôster: o nome dele num cartaz vermelho
      c.fillStyle = '#8f1a22'; c.fillRect(x, y, w, h);
      c.fillStyle = '#fbf3e2'; c.textAlign = 'center'; c.font = `${w * 0.16}px "Instrument Serif", Georgia, serif`;
      const linhas: string[] = [];
      for (const p of this.o.filme.split(' ')) { const u = linhas[linhas.length - 1]; if (u !== undefined && c.measureText(`${u} ${p}`).width < w - 20) linhas[linhas.length - 1] = `${u} ${p}`; else linhas.push(p); }
      linhas.slice(0, 7).forEach((l, i, a) => c.fillText(l, meio, y + h / 2 + (i - (a.length - 1) / 2) * w * 0.18, w - 16));
    }
    c.restore();
    c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(meio, y - 15, 7, 0, 7); c.fill();
    return cv;
  }
  private mastro(c: CanvasRenderingContext2D, x: number, y: number, S: number, giro: number) {
    const k = S / (this.o.pc ? 360 : 272), base = y - S * 0.36, pe = y - S * 0.8 + 16 * k, cv = this.estandarte;
    if (cv) {
      const w = this.o.pc ? 206 : 172, lw = (cv.width / 2) * k, lh = (cv.height / 2) * k;
      c.save(); c.translate(x, base); c.rotate(giro); c.translate(-x, -base);
      c.drawImage(cv, x - lw / 2, pe - (w * 1.5 + 34) * k, lw, lh);
      c.restore();
    }
    return { x, y: pe };
  }
  private estrelas(c: CanvasRenderingContext2D, t: number, m: { x: number; y: number }) {
    if (!this.estrela || t < this.plano.estrelas[0]?.t) return;
    const e = this.e, d = 39 * e, y = m.y - 30 * e, x0 = m.x - 2 * d;
    c.fillStyle = 'rgba(14,8,10,.82)'; caixa(c, x0 - 27 * e, y - 25 * e, 4 * d + 54 * e, 50 * e, 25 * e); c.fill();
    for (let i = 0; i < 5; i++) {
      const s = this.plano.estrelas.find((z) => z.i === i && t >= z.t), u = s ? t - s.t : 0;
      const k = (s ? 1 + 0.9 * Math.exp(-9 * u) : 1) * 1.85 * e;
      c.save(); c.translate(x0 + i * d, y); c.scale(k, k);
      c.fillStyle = '#4a3f38'; c.fill(this.estrela);
      if (s) {
        if (u < 0.5) {
          c.globalAlpha = 1 - u * 2; c.strokeStyle = '#ffe3a6'; c.lineWidth = 0.9;
          for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4, r = 10 + 16 * u; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); c.stroke(); }
          c.globalAlpha = 1;
        }
        if (s.v < 1) { c.beginPath(); c.rect(-12, -12, 12, 24); c.clip(); } // meia estrela de verdade
        c.fillStyle = '#f2c97f'; c.fill(this.estrela);
      }
      c.restore();
    }
  }
  private graos(c: CanvasRenderingContext2D, dt: number) {
    const e = this.e;
    for (const p of this.pipocas) {
      if (!p.parada) {
        p.vy += 980 * e * dt * (p.vy > 190 * e ? 0.25 : 1);
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.vy > 0 && p.y > p.chao) { p.y = p.chao; if (p.vy > 110) { p.vy *= -0.34; p.vx *= 0.5; p.va *= 0.5; } else p.parada = true; }
      }
      const im = this.img[GRAOS[p.g]];
      if (!im || p.y < -30) continue;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.drawImage(im, -p.r, -p.r, 2 * p.r, 2 * p.r); c.restore();
    }
    if (this.pipocas.length > 320) this.pipocas.splice(0, this.pipocas.length - 320);
  }
}

function caixa(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
