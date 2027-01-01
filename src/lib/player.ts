// Tocador de sons gravados (mp3), para o app todo. Quem usa diz quais são os arquivos e em que nome guardar o liga e desliga.
// Ele usa a Web Audio, a "mesa de som" do navegador: várias faixas tocam juntas e cada uma tem o próprio volume.
// Regras: nada toca antes de um toque da pessoa (os navegadores proíbem), e o app em segundo plano fica em silêncio.
// Se o som não existir ou não baixar, nada quebra: só fica mudo.
import { useSyncExternalStore } from 'react';

let ctx: AudioContext | null = null; // um só para o app inteiro
const playing = new Set<object>(); // tocadores em uso: sem nenhum, a mesa de som descansa

function wakeAudio(): AudioContext | null {
  if (typeof AudioContext !== 'function') return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => { /* ainda sem um toque */ });
    return ctx;
  } catch { return null; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!ctx || !playing.size) return;
  void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => { /* ok */ });
});

/** Um efeito que demorou mais que isto para baixar não toca mais: sairia fora de hora. */
const LATE = 0.35;

export function createPlayer(files: Record<string, string>, key: string) {
  const me = {};
  let on = true;
  try { on = localStorage.getItem(key) !== '0'; } catch { /* mantém ligado */ }
  const listeners = new Set<() => void>();
  let out: GainNode | null = null; // o volume geral deste tocador
  const raw = new Map<string, Promise<ArrayBuffer | null>>();
  const ready = new Map<string, Promise<AudioBuffer | null>>();
  let loop: { names: string[]; from: number; to: number } | null = null;
  let tracks: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  let levels: number[] = [];
  let turn = 0; // muda quando a música para: a que ainda estava baixando desiste

  const download = (name: string) => {
    let file = raw.get(name);
    if (!file) {
      file = fetch(files[name]).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      raw.set(name, file);
      void file.then((f) => { if (!f) raw.delete(name); }); // falhou: tenta de novo na próxima
    }
    return file;
  };
  const sound = (name: string, audio: AudioContext) => {
    let s = ready.get(name);
    if (!s) {
      s = download(name).then((f) => (f ? audio.decodeAudioData(f) : null)).catch(() => null);
      ready.set(name, s);
      void s.then((b) => { raw.delete(name); if (!b) ready.delete(name); });
    }
    return s;
  };
  const wake = () => {
    if (!on) return null;
    const audio = wakeAudio();
    if (!audio) return null;
    playing.add(me);
    if (!out) { out = audio.createGain(); out.connect(audio.destination); }
    return audio;
  };
  /** Volume de cada camada (0 a 1). `slow`: quanto demora para chegar lá. */
  const mix = (next: number[], slow = 1.4) => {
    levels = next;
    if (ctx) for (const [i, { gain }] of tracks.entries()) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(next[i] ?? 0, ctx.currentTime, slow);
    }
  };
  const startLoop = async () => {
    const audio = loop && wake();
    if (!loop || !audio || !out || tracks.length) return;
    const { names, from, to } = loop, mine = ++turn;
    const buffers = await Promise.all(names.map((n) => sound(n, audio)));
    if (mine !== turn || !out || buffers.some((b) => !b)) return;
    const at = audio.currentTime + 0.1; // todas no mesmo instante: são camadas da mesma música
    tracks = buffers.map((buffer) => {
      const source = audio.createBufferSource(), gain = audio.createGain();
      source.buffer = buffer; source.loop = true; source.loopStart = from; source.loopEnd = to;
      gain.gain.value = 0;
      source.connect(gain).connect(out!);
      source.start(at, from);
      return { source, gain };
    });
    mix(levels, 0.4); // a primeira entrada é mais rápida: a pessoa está esperando a música
  };
  const stopLoop = () => { turn++; for (const t of tracks) { try { t.source.stop(); } catch { /* já parou */ } } tracks = []; };

  return {
    get on() { return on; },
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    /** Baixa antes, para tocar na hora. Com o som desligado, não gasta internet. */
    preload(names = Object.keys(files)) { if (on) for (const n of names) if (!ready.has(n)) void download(n); },
    /** Toca um efeito uma vez. */
    async play(name: string, volume = 1) {
      const audio = wake();
      if (!audio) return;
      const asked = audio.currentTime;
      const buffer = await sound(name, audio);
      if (!buffer || !on || !out || audio.currentTime - asked > LATE) return;
      const source = audio.createBufferSource(), gain = audio.createGain();
      source.buffer = buffer; gain.gain.value = volume;
      source.connect(gain).connect(out);
      source.start();
    },
    /** Toca um som que a imagem vai seguir. Devolve o instante (no relógio do performance.now) em que o segundo 0 dele chega ao
     *  ouvido, já com o atraso do fone. Sem som, devolve quase agora: a animação roda igual. Espera no máximo `wait` segundos. */
    async cue(name: string, wait = 2.5): Promise<number> {
      const audio = wake();
      const buffer = audio && await Promise.race([sound(name, audio), new Promise<null>((r) => { setTimeout(() => r(null), wait * 1000); })]);
      if (!audio || !buffer || !out) return performance.now() + 60;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(out);
      source.start(audio.currentTime + 0.25);
      return performance.now() + 250 + Math.min(0.25, audio.outputLatency || audio.baseLatency || 0) * 1000;
    },
    /** Toca vários sons com hora marcada, todos no mesmo relógio: é o que mantém uma cena longa sincronizada.
     *  `at` é o segundo da cena em que cada um entra. `from` diz em que segundo a cena já está (0 é o começo): quem liga o som
     *  no meio ouve a música do ponto certo. Devolve o instante (performance.now) do segundo 0 e um jeito de parar tudo.
     *  Sem som, ou se ele demorar mais que `wait` segundos, a cena roda igual, muda. */
    async score(parts: { name: string; at: number }[], from: () => number = () => 0, wait = 4): Promise<{ zero: number; stop: () => void }> {
      const audio = wake();
      const buffers = audio && await Promise.race([Promise.all(parts.map((p) => sound(p.name, audio))), new Promise<null>((r) => { setTimeout(() => r(null), wait * 1000); })]);
      if (!audio || !buffers || !out) return { zero: performance.now() + 60 - from() * 1000, stop: () => { /* nada tocando */ } };
      const delay = Math.min(0.25, audio.outputLatency || audio.baseLatency || 0);
      const now = audio.currentTime, already = from();
      const t0 = already > 0 ? now - already - delay : now + 0.12; // no meio da cena, o som já entra adiantado para compensar o fone
      const sources = parts.flatMap(({ at }, i) => {
        const buffer = buffers[i], when = t0 + at, late = Math.max(0, now - when);
        if (!buffer || late >= buffer.duration) return [];
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(out!);
        source.start(Math.max(when, now), late);
        return [source];
      });
      return { zero: performance.now() + (t0 - now + delay) * 1000, stop: () => { for (const source of sources) { try { source.stop(); } catch { /* já parou */ } } } };
    },
    /** Música em camadas, repetindo do segundo `from` ao `to`. Começa em silêncio: quem dá o volume é o `mix`. */
    music(names: string[], from: number, to: number) {
      if (loop) { wake(); return; } // já pedida: só acorda o áudio, se o navegador ainda esperava um toque
      loop = { names, from, to };
      void startLoop();
    },
    mix,
    toggle() {
      on = !on;
      try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* ok */ }
      if (on) { wake(); void startLoop(); }
      if (ctx && out) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.06);
      listeners.forEach((l) => l());
    },
    /** Saiu da tela: silêncio, e a memória dos sons é liberada. */
    stop() {
      stopLoop(); loop = null; levels = [];
      out?.disconnect(); out = null;
      raw.clear(); ready.clear();
      playing.delete(me);
      if (!playing.size) void ctx?.suspend().catch(() => { /* ok */ });
    },
  };
}
export type Player = ReturnType<typeof createPlayer>;

/** Diz se o som está ligado e avisa quando muda. */
export const usePlayerOn = (p: Player) => useSyncExternalStore(p.subscribe, () => p.on);
