// "Seus favoritos": a imagem para compartilhar depois de votar, com o 1º lugar de cada categoria. 1080x1920, no mesmo canvas do lib/share.
// Três estilos: Créditos (como o fim de um filme), Lanterna (o logo ilumina o seu filme do ano) e Envelope (a carta com os votos).
// 9:16 é o formato dos stories do Instagram e do status do WhatsApp. Os dois cobrem o alto com o nome de quem postou e, em celular
// mais baixo, o pé com a barra de resposta: por isso o logo e os nomes ficam longe das bordas, e no pé vai só o que pode sumir.
// As medidas são de um desenho de 432x768. Votou em poucas categorias: o destaque e as fotos crescem para ocupar o lugar.
import { posterUrl, proxiedPoster } from '../lib/api';
import { OURO_INFO, type OuroCat, type OuroVote } from '../lib/ouro';
import { cached, fontsReady, roundRect, SANS, SERIF, W, wrapText } from '../lib/share';

export type FavStyle = 'creditos' | 'lanterna' | 'envelope';

/** Da categoria mais importante para a menos. Sem voto em Filme do ano, a primeira que houver fica em destaque, com o nome dela. */
const ORDER: OuroCat[] = ['ano', 'nac', 'dir', 'atriz', 'ator', 'terror', 'animacao', 'roubado', 'roteiro', 'foto', 'design', 'trilha', 'surpresa'];
const LABEL: Record<OuroCat, string> = {
  ano: 'Filme do ano', nac: 'Filme nacional', dir: 'Direção', atriz: 'Atriz', ator: 'Ator', terror: 'Terror', animacao: 'Animação', roubado: 'Roubado do cinema',
  roteiro: 'Roteiro', foto: 'Fotografia', design: 'Design de produção', trilha: 'Trilha sonora', surpresa: 'Surpresa', decepcao: 'Maior decepção',
};

/** Um voto pronto para desenhar. `photo2`: a segunda pessoa de uma dupla de direção */
export type Fav = OuroVote & { photo2?: string };
/** O que vai na imagem: o destaque, o resto em ordem de importância e a decepção, sempre à parte. */
export function favPlan(votes: Fav[], showBad: boolean) {
  const first = (c: OuroCat) => votes.find((v) => v.cat === c); // a ordem na categoria é a ordem dos lugares
  const [hero, ...rest] = ORDER.map(first).filter((v): v is Fav => !!v);
  return { hero, rest, bad: showBad ? first('decepcao') : undefined };
}

/** Nome comprido não cabe na frase: fica o primeiro. */
export const shortName = (name: string) => (name.length > 21 ? name.split(/\s+/)[0].slice(0, 21) : name);

const PAPER = '#fbf3e2', INK = '#1b1307', SOFT = '#6b5c45', RED = '#a3222a', GOLD = '#f2c97f', NIGHT = '#0f0e11', DIM = '#b3a78f';
const PW = 432, PH = 768;
/** Daqui para cima, só fundo: é onde fica o nome de quem postou */
const SAFE = 62;
type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | null;
interface Scene { hero: Fav; rest: Fav[]; bad?: Fav; who: string; get: (p?: string) => Img; logo: Img; scene: Img }
const title = (v: Fav) => v.person?.name ?? v.film.t;
const heading = ({ hero, who }: Scene) => (hero.cat === 'ano' ? 'O filme' : OURO_INFO[hero.cat].name) + ` de 2026 para ${who}`;

/** Escreve uma linha. */
function say(c: Ctx, text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(text, x, y);
}
const serif = (n: number) => `400 ${n}px ${SERIF}`, sans = (n: number, w = 500) => `${w} ${n}px ${SANS}`;
const sizes = (from: number, to: number, step = 2) => Array.from({ length: Math.floor((from - to) / step) + 1 }, (_, i) => from - i * step);

/** O maior tamanho em que o texto cabe inteiro; se nem o menor couber, ele termina em reticências. */
function fit(c: Ctx, text: string, maxW: number, lines: number, sizes: number[]) {
  for (const size of sizes) {
    c.font = `400 ${size}px ${SERIF}`;
    const got = wrapText(c, text, maxW, lines);
    const whole = got.join(' ') === text.trim().replace(/\s+/g, ' ') && got.every((l) => c.measureText(l).width <= maxW);
    if (whole || size === sizes[sizes.length - 1]) return { size, lines: balance(c, got, maxW) };
  }
  return { size: sizes[0], lines: [text] };
}
/** O nome do destaque: numa linha só enquanto couber com letra grande (de `from` até `least`); senão quebra, com letra menor. */
function headline(c: Ctx, text: string, maxW: number, from: number, least: number, more: number, min: number) {
  const one = fit(c, text, maxW, 1, sizes(from, least));
  return one.lines[0].endsWith('…') ? fit(c, text, maxW, more, sizes(least, min)) : one;
}
/** Duas linhas de tamanho parecido, em vez de uma cheia e uma palavra solta. */
function balance(c: Ctx, lines: string[], maxW: number) {
  if (lines.length !== 2) return lines;
  const words = lines.join(' ').split(' ');
  let best = lines, gap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], [a, b] = two.map((l) => c.measureText(l).width);
    if (Math.max(a, b) <= maxW && Math.max(a, b) < gap) { best = two; gap = Math.max(a, b); }
  }
  return best;
}
/** Preenche a caixa com a foto, sem esticar. Em gente, o corte guarda o alto, onde fica o rosto. */
function cover(c: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, top = 0.5) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * top, sw, sh, x, y, w, h);
}
function shadow(c: Ctx, blur: number, y: number, a: number) { const k = W / PW; c.shadowColor = `rgba(60,30,0,${a})`; c.shadowBlur = blur * k; c.shadowOffsetY = y * k; }

function poster(c: Ctx, v: Fav, img: Img, x: number, y: number, w: number, h: number) {
  const r = Math.max(4, w * 0.075);
  c.save(); shadow(c, w * 0.16, w * 0.06, 0.28); roundRect(c, x, y, w, h, r); c.fillStyle = '#3a2c22'; c.fill(); c.restore();
  c.save(); roundRect(c, x, y, w, h, r); c.clip();
  if (img) cover(c, img, x, y, w, h);
  else { // sem pôster no TMDB: o título no lugar
    c.fillStyle = '#f2c97f'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const t = fit(c, v.film.t, w * 0.84, 4, [w * 0.17, w * 0.14, w * 0.12]);
    t.lines.forEach((l, i) => c.fillText(l, x + w / 2, y + h / 2 + (i - (t.lines.length - 1) / 2) * t.size * 1.05));
  }
  c.restore();
}
function face(c: Ctx, name: string, imgs: Img[], x: number, y: number, d: number) {
  const circle = () => { c.beginPath(); c.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); };
  c.save(); shadow(c, d * 0.12, d * 0.045, 0.24); circle(); c.fillStyle = '#4a2a22'; c.fill(); c.restore();
  c.save(); circle(); c.clip();
  const w = d / imgs.length, names = name.split(/, | e /);
  imgs.forEach((img, i) => {
    if (img) return cover(c, img, x + w * i, y, w, d, 0.18);
    const p = (imgs.length > 1 ? names[i] ?? name : name).replace('@', '').split(/\s+/).filter(Boolean);
    c.fillStyle = '#f2c97f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${w * 0.5}px ${SERIF}`;
    c.fillText(((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(), x + w * (i + 0.5), y + d * 0.52);
  });
  c.restore();
}
/** O pôster ou, em atriz, ator e direção, o rosto com o pôster do filme no canto. `h` é a altura do pôster. Devolve a largura. */
function picture(c: Ctx, v: Fav, get: (p?: string) => Img, cx: number, y: number, h: number, maxW = Infinity, edge = PAPER) {
  const w = h / 1.5;
  if (!v.person) { poster(c, v, get(v.film.img), cx - w / 2, y, w, h); return; }
  const d = Math.min(h * 0.94, maxW), pw = d * 0.33, ph = pw * 1.5, x = cx - d / 2, top = y + h - d; // encosta embaixo, perto do nome
  face(c, v.person.name, [get(v.person.photo), ...(v.photo2 === undefined ? [] : [get(v.photo2)])], x, top, d);
  const px = x + d - pw * 0.86, py = top + d - ph;
  c.save(); roundRect(c, px - 1.5, py - 1.5, pw + 3, ph + 3, 4.5); c.fillStyle = edge; c.fill(); c.restore();
  poster(c, v, get(v.film.img), px, py, pw, ph);
}

/** Logo e nome do app, com o alto em y. */
function brand(c: Ctx, logo: Img, x: number, y: number, align: 'left' | 'center' = 'left') {
  c.font = serif(26);
  const left = align === 'center' ? x - (41 + c.measureText('Lanterninha').width) / 2 : x;
  if (logo) { c.save(); roundRect(c, left, y, 31, 31, 7); c.clip(); c.drawImage(logo, left, y, 31, 31); c.restore(); }
  say(c, 'Lanterninha', left + 41, y + 23.5, serif(26), PAPER);
}
/** Assinatura no pé, como nas outras imagens de compartilhar do app. */
function sign(c: Ctx, logo: Img, y: number) {
  brand(c, logo, 26, y);
  say(c, 'lanterninha.com', PW - 26, y + 12, sans(11, 600), PAPER, 'right');
  say(c, 'Imagens: TMDB', PW - 26, y + 28, sans(11, 400), DIM, 'right');
}
function lines(c: Ctx, t: { size: number; lines: string[] }, x: number, y: number, color: string, align: CanvasTextAlign, lh = 0.96) {
  t.lines.forEach((l, i) => say(c, l, x, y + i * t.size * lh, serif(t.size), color, align));
}

// ---------- Créditos: uma cena do filme em destaque em cima e o resto como no fim de um filme

function credits(c: Ctx, s: Scene) {
  const { hero, rest, bad, get } = s, n = rest.length;
  const row = n > 9 ? 26 : n > 6 ? 30 : n > 3 ? 35 : 40, name = n > 9 ? 19 : n > 6 ? 22 : n > 3 ? 26 : 29, tag = n > 9 ? 11.5 : 12.5;
  const film = hero.person?.name ? hero.film.t : '';
  const h = n * row + (bad ? row + (n ? 10 : 0) : 0), listTop = 682 - h;
  const t = headline(c, title(hero), PW - 48, n > 6 ? 64 : n ? 76 : 92, 48, 2, 30), lh = t.size * 0.94;
  // A primeira linha do título. Com poucos votos ela não desce até o pé: a cena é deitada, e esticar demais cortaria quem está nela
  const base = Math.min(listTop - 26 - (film ? 24 : 0) - (t.lines.length - 1) * lh, n || bad ? 540 : 580);

  c.fillStyle = '#0b0a0d'; c.fillRect(0, 0, PW, PH);
  const photos = hero.person ? [get(hero.person.photo), ...(hero.photo2 === undefined ? [] : [get(hero.photo2)])].filter((i): i is HTMLImageElement => !!i) : [];
  const art = photos.length ? photos : [s.scene ?? get(hero.film.img)].filter((i): i is HTMLImageElement => !!i);
  if (!art.length) beams(c, 60, base - 90, 1);
  // O alto da imagem é da foto; o nome do filme entra por cima do pé dela
  const artH = Math.max(base + 10, 300), top = photos.length ? 0.15 : s.scene ? 0.5 : 0.2;
  art.forEach((img, i) => cover(c, img, (PW / art.length) * i, 0, PW / art.length, artH, top));
  let g = c.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, 'rgba(11,10,13,.5)'); g.addColorStop(1, 'rgba(11,10,13,0)'); c.fillStyle = g; c.fillRect(0, 0, PW, 96);
  const from = Math.max(60, base - t.size - 120), to = artH;
  g = c.createLinearGradient(0, from, 0, to);
  g.addColorStop(0, 'rgba(11,10,13,0)'); g.addColorStop(0.6, 'rgba(11,10,13,.74)'); g.addColorStop(1, '#0b0a0d');
  c.fillStyle = g; c.fillRect(0, from, PW, PH - from);

  say(c, heading(s), PW / 2, base - t.size * 0.86 - 7, sans(12.5, 600), GOLD, 'center');
  lines(c, t, PW / 2, base, PAPER, 'center', 0.94);
  if (film) say(c, film, PW / 2, base + (t.lines.length - 1) * lh + 26, sans(13), DIM, 'center');
  [...rest, ...(bad ? [bad] : [])].forEach((v, i) => {
    const y = listTop + (i + 0.72) * row + (v === bad && n ? 10 : 0);
    say(c, LABEL[v.cat], 164, y, sans(tag, 400), v === bad ? '#f0686c' : DIM, 'right');
    const f = fit(c, title(v), PW - 178 - 14, 1, sizes(name, 12, 1));
    say(c, f.lines[0], 178, y, serif(f.size), PAPER);
  });
  sign(c, s.logo, 706); // no pé: no alto, ele cairia em cima do título de muitos pôsteres
  ['#e8494f', GOLD, PAPER].forEach((color, i) => { c.fillStyle = color; c.fillRect((PW / 3) * i, PH - 5, PW / 3, 5); });
}

// ---------- Lanterna: o logo é a cena

/** Os três fachos e a lente, nos mesmos ângulos do logo. */
function beams(c: Ctx, x: number, y: number, alpha = 1) {
  const far = 1000, at = (deg: number) => [x + Math.cos(deg * Math.PI / 180) * far, y + Math.sin(deg * Math.PI / 180) * far] as const;
  c.save(); c.globalAlpha = alpha;
  ([['#f0575b', '#c7323a', -88, -61], ['#f2c97f', '#d49f4e', -56.5, -31], ['#fbf3e2', '#e3d6ba', -27, -4.5]] as const).forEach(([near, end, a, b]) => {
    const g = c.createRadialGradient(x, y, 0, x, y, 460);
    g.addColorStop(0, near); g.addColorStop(1, end);
    c.beginPath(); c.moveTo(x, y); c.lineTo(...at(a)); c.lineTo(...at(b)); c.closePath(); c.fillStyle = g; c.fill();
  });
  c.restore();
}
function lens(c: Ctx, x: number, y: number, r: number) {
  [[r * 1.375, NIGHT], [r, PAPER], [r * 0.44, NIGHT]].forEach(([d, color]) => { c.beginPath(); c.arc(x, y, d as number, 0, Math.PI * 2); c.fillStyle = color as string; c.fill(); });
}
function lantern(c: Ctx, s: Scene) {
  const { hero, rest, bad, get } = s;
  // As quatro mais importantes têm foto; as outras vão em texto, em duas colunas. Treze fotos deixavam tudo espremido
  const photos = rest.slice(0, 4), names = rest.slice(4), rows = Math.ceil(names.length / 2);
  const end = bad ? (rows ? 618 : 608) : 652, rowH = 35.5, listTop = end - rows * rowH;
  const colW = photos.length ? (PW - 28) / photos.length : 0, small = photos.length > 3;
  const ph = !photos.length ? 0 : Math.min(rows > 2 ? 86 : rows ? 104 : 150, colW * 1.3), textH = small ? 47 : 58;
  const photoTop = photos.length ? listTop - (rows ? 18 : 0) - textH - ph : listTop;

  const film = hero.person ? hero.film.t : '', left = 106, room = PW - left - 20;
  const t = headline(c, title(hero), room, rows > 2 ? 60 : 68, 38, 2, 24);
  const block = 36 + t.size * (0.84 + (t.lines.length - 1) * 0.94) + (film ? 15 + t.size * 0.16 : 0);
  const x = 58, y = Math.min(photoTop - 24 - block, 530), h = Math.min(y - 34, 410), w = h / 1.5; // altura da lente e do pôster

  c.fillStyle = NIGHT; c.fillRect(0, 0, PW, PH);
  c.save(); c.beginPath(); c.rect(0, 0, PW, y + 60); c.clip(); beams(c, x, y); c.restore();
  lens(c, x, y, 29);
  c.save(); c.translate(PW - 30 - (hero.person ? h * 0.47 : w / 2), 42 + h / 2);
  if (!hero.person) c.rotate(0.06);
  picture(c, hero, get, 0, -h / 2, h, Infinity, NIGHT); c.restore();

  say(c, heading(s), left, y + 32, sans(12.5, 600), GOLD);
  lines(c, t, left - 1, y + 36 + t.size * 0.84, PAPER, 'left', 0.94);
  if (film) say(c, wrapLine(c, film, room, sans(12.5)), left, y + block, sans(12.5), DIM);

  photos.forEach((v, i) => {
    const cx = PW / 2 + (i - (photos.length - 1) / 2) * colW;
    picture(c, v, get, cx, photoTop, ph, colW * 0.82, NIGHT);
    say(c, LABEL[v.cat], cx, photoTop + ph + (small ? 15 : 19), sans(small ? 10.5 : 12, 400), DIM, 'center');
    const f = fit(c, title(v), colW - 6, 2, small ? sizes(17, 12, 1) : sizes(photos.length > 1 ? 21 : 30, 14));
    lines(c, f, cx, photoTop + ph + (small ? 17 : 22) + f.size * 0.88, PAPER, 'center', 0.98);
  });
  names.forEach((v, i) => {
    const lx = i % 2 ? PW / 2 + 12 : 26, ly = listTop + Math.floor(i / 2) * rowH;
    say(c, LABEL[v.cat], lx, ly + 10, sans(10.5, 400), DIM);
    const f = fit(c, title(v), PW / 2 - 38, 1, sizes(18, 12, 0.5)); say(c, f.lines[0], lx, ly + 27, serif(f.size), PAPER);
  });
  if (bad) {
    say(c, LABEL.decepcao, 26, 645, sans(11.5, 400), '#f0686c');
    const f = fit(c, bad.film.t, 270, 1, sizes(19, 13, 1)); say(c, f.lines[0], 123, 645.5, serif(f.size), PAPER);
  }
  c.strokeStyle = 'rgba(251,243,226,.16)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(26, 668); c.lineTo(PW - 26, 668); c.stroke();
  sign(c, s.logo, 682);
}
const wrapLine = (c: Ctx, text: string, w: number, font: string) => { c.font = font; return wrapText(c, text, w, 1)[0]; };

// ---------- Envelope: a carta com os votos, na frente da cortina da votação

function envelope(c: Ctx, s: Scene) {
  const { hero, rest, bad, get } = s, mid = PW / 2;
  for (let x = 0; x < PW; x += 43) { // as dobras da cortina, como no votar.css
    const g = c.createLinearGradient(x, 0, x + 43, 0);
    ([[0, '#4d0b11'], [12 / 43, '#8f1a22'], [21 / 43, '#c7323a'], [31 / 43, '#96202a'], [1, '#4d0b11']] as const).forEach(([p, color]) => g.addColorStop(p, color));
    c.fillStyle = g; c.fillRect(x, 0, 43.5, PH);
  }
  let g: CanvasGradient = c.createRadialGradient(mid, 310, 0, mid, 310, 430);
  g.addColorStop(0, 'rgba(7,4,6,.15)'); g.addColorStop(1, 'rgba(7,4,6,.82)'); c.fillStyle = g; c.fillRect(0, 0, PW, PH);
  brand(c, s.logo, mid, SAFE, 'center');

  const L = 34, R = PW - 34, inL = L + 22, inR = R - 22, inW = inR - inL;
  c.save(); shadow(c, 50, 20, 0); c.shadowColor = 'rgba(0,0,0,.5)'; roundRect(c, L, 108, R - L, 640, 14);
  g = c.createLinearGradient(0, 108, 0, 740); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f3e4c4'); c.fillStyle = g; c.fill(); c.restore();
  // Até 4, uma coluna; com mais, duas. A foto do destaque fica com a altura que sobrar
  const cols = rest.length > 4 ? 2 : 1, rows = Math.ceil(rest.length / cols), top = 126, end = bad ? 606 : 616;
  const film = hero.person ? hero.film.t : '', side = rows > 2;
  const rowH = rows ? Math.min((end - top - 194 - 22) / rows, 50) : 0;
  const textH = side ? 0 : 158, pic = Math.min(end - top - rows * rowH - textH - (rows ? 24 : 0), side ? 236 : 330);
  const w = hero.person ? pic * 0.94 : pic / 1.5, listTop = end - rows * rowH;
  const hy = top + (listTop - (rows ? 24 : 0) - top - pic - textH) / 2 + (side ? 0 : 62);
  /** De quem é, em duas linhas. Nome que não cabe ao lado de "Os favoritos de" ganha a linha de baixo só para ele, em vez de ser cortado */
  const whose = (room: number, size: number) => {
    const one = fit(c, `Os favoritos de ${s.who}`, room, 1, sizes(size, size - 5, 0.5));
    if (!one.lines[0].endsWith('…')) return { size: one.size, lines: [one.lines[0], 'em 2026'] };
    const two = fit(c, `de ${s.who}`, room, 1, sizes(size, 12, 0.5));
    return { size: two.size, lines: ['Os favoritos de 2026', two.lines[0]] };
  };
  c.save(); c.translate(side ? inL + w / 2 + 3 : mid, hy + pic / 2); if (!hero.person) c.rotate(-0.05);
  picture(c, hero, get, 0, -pic / 2, pic, Infinity, '#fffaf0'); c.restore();
  if (side) {
    const x = inL + w + (hero.person ? 26 : 22), room = inR - x + 6;
    let t = headline(c, title(hero), room, 46, 36, 4, 20);
    for (let z = t.size - 2; t.lines.length * t.size > pic * 0.5 && z >= 20; z -= 2) t = fit(c, title(hero), room, 4, sizes(z, 20));
    const o = whose(room, 23);
    // De quem é, no alto da foto; o destaque, no pé dela
    lines(c, o, x, hy + 6 + o.size * 0.8, SOFT, 'left', 1.05);
    const y = hy + pic - 8 - 5 - t.size * (0.86 + (t.lines.length - 1) * 0.95) - (film ? 19 : 0);
    say(c, LABEL[hero.cat], x, y, sans(13, 600), RED);
    lines(c, t, x, y + 5 + t.size * 0.86, INK, 'left', 0.95);
    if (film) say(c, wrapLine(c, film, room, sans(12)), x, y + 5 + t.size * (0.86 + (t.lines.length - 1) * 0.95) + 19, sans(12), SOFT);
  } else {
    const t = headline(c, title(hero), inW, 50, 34, 2, 22), y = hy + pic + 27, o = whose(inW, 25);
    lines(c, o, mid, hy - 66 + o.size * 0.8, SOFT, 'center', 1);
    say(c, LABEL[hero.cat], mid, y, sans(13, 600), RED, 'center');
    lines(c, t, mid, y + 4 + t.size * 0.86, INK, 'center', 0.95);
    if (film) say(c, film, mid, y + 4 + t.size * (0.86 + (t.lines.length - 1) * 0.95) + 18, sans(12), SOFT, 'center');
  }
  const colW = cols > 1 ? (inW - 18) / 2 : inW;
  rest.forEach((v, i) => {
    const x = inL + (i % cols) * (colW + 18), y = listTop + Math.floor(i / cols) * rowH;
    say(c, LABEL[v.cat], x, y + rowH * 0.34, sans(10, 600), RED);
    const f = fit(c, title(v), colW, 1, sizes(cols > 1 ? 18 : 23, 11.5, 0.5));
    say(c, f.lines[0], x, y + rowH * 0.8, serif(f.size), INK);
    c.strokeStyle = 'rgba(107,92,69,.24)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y + rowH); c.lineTo(x + colW, y + rowH); c.stroke();
  });
  if (bad) { // cabe no bico do envelope: mais comprido, letra menor
    const f = fit(c, `P.S. Maior decepção: ${bad.film.t}`, 236, 1, sizes(19, 12, 0.5));
    say(c, f.lines[0], mid, 638, serif(f.size), SOFT, 'center');
  }

  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 50; c.shadowOffsetY = -18;
  c.beginPath(); c.moveTo(0, 598); c.lineTo(mid, 718); c.lineTo(PW, 598); c.lineTo(PW, PH + 40); c.lineTo(0, PH + 40); c.closePath();
  g = c.createLinearGradient(0, 598, 0, PH); g.addColorStop(0, '#b8272f'); g.addColorStop(1, '#8a1820'); c.fillStyle = g; c.fill(); c.restore();
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 604); c.lineTo(mid, 724); c.lineTo(PW, 604); c.stroke();
  c.beginPath(); c.arc(mid, 718, 37, 0, Math.PI * 2); c.fillStyle = GOLD; c.fill();
  c.save(); c.beginPath(); c.arc(mid, 718, 32.5, 0, Math.PI * 2); c.fillStyle = '#131116'; c.fill();
  [['#e8494f', -13, 13, 2, -20, 12, -13], [GOLD, -13, 13, 13, -11, 20, 0], [PAPER, -13, 13, 21, 2, 23, 13]].forEach(([color, ...p]) => {
    const [a, b, d, e, f, k] = (p as number[]).map((v, i) => v * 1.08 + (i % 2 ? 718 : mid));
    c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, k); c.closePath(); c.fillStyle = color as string; c.fill();
  });
  [[7, PAPER], [2.9, '#131116']].forEach(([r, color]) => { c.beginPath(); c.arc(mid - 14, 732, r as number, 0, Math.PI * 2); c.fillStyle = color as string; c.fill(); });
  c.restore();
  say(c, 'lanterninha.com', 24, PH - 24, sans(11, 600), PAPER);
  say(c, 'Imagens: TMDB', PW - 24, PH - 24, sans(11, 400), '#f0d9c0', 'right');
}

const DRAW: Record<FavStyle, (c: Ctx, s: Scene) => void> = { creditos: credits, lanterna: lantern, envelope };

/** Gera a imagem (JPG). `scene`: a cena do filme em destaque, sem texto por cima, para os Créditos; sem ela, vai o pôster.
 *  Foto que não baixar vira as iniciais ou o título: a imagem sai do mesmo jeito. */
export async function makeFavorites(votes: Fav[], name: string, style: FavStyle, showBad = true, scene = ''): Promise<Blob | null> {
  const { hero, rest, bad } = favPlan(votes, showBad);
  const who = shortName(name);
  if (!hero) return null;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = W * PH / PW;
  const c = cv.getContext('2d'); if (!c) return null;
  const big = [hero.film.img, hero.person?.photo, hero.photo2];
  const small = style === 'lanterna' ? rest.flatMap((v) => [v.film.img, v.person?.photo, v.photo2]) : []; // os outros estilos só escrevem os nomes
  const images = new Map<string, Img>();
  const load = async (p: string | undefined, size: 'w342' | 'w780') => { if (p && !images.has(p)) { images.set(p, null); images.set(p, await cached(proxiedPoster(p, size), true)); } };
  // Direto do TMDB, que deixa desenhar: o /api/img não tem o tamanho grande
  const [logo, art] = await Promise.all([cached('/logo.svg'), style === 'creditos' && scene ? cached(posterUrl(scene, 'w1280'), true) : null, fontsReady(), ...big.map((p) => load(p, 'w780')), ...small.map((p) => load(p, 'w342'))]);
  c.scale(W / PW, W / PW); c.imageSmoothingQuality = 'high';
  DRAW[style](c, { hero, rest, bad, who, get: (p) => (p ? images.get(p) ?? null : null), logo, scene: art });
  return new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.92));
}
