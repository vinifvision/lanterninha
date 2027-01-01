// @vitest-environment jsdom
// O tocador de sons, com uma "mesa de som" de mentira: o jsdom não tem áudio.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const param = () => ({ value: 1, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
class FakeAudio {
  static made: FakeAudio[] = [];
  state = 'running'; currentTime = 0; destination = {};
  sources: { buffer: unknown; loop: boolean; loopStart: number; loopEnd: number; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  gains: { gain: ReturnType<typeof param> }[] = [];
  constructor() { FakeAudio.made.push(this); }
  resume = vi.fn(async () => { this.state = 'running'; });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  createGain() { const g = { gain: param(), connect: (to: unknown) => to, disconnect: vi.fn() }; this.gains.push(g); return g; }
  createBufferSource() { const s = { buffer: null, loop: false, loopStart: 0, loopEnd: 0, connect: (to: unknown) => to, start: vi.fn(), stop: vi.fn() }; this.sources.push(s); return s; }
  decodeAudioData = async (b: unknown) => b;
}
const settle = () => new Promise((r) => setTimeout(r, 0));
const saved = new Map<string, string>();
let get: ReturnType<typeof vi.fn>;
const FILES = { a: '/a.mp3', f1: '/f1.mp3', f2: '/f2.mp3' };
const load = async () => (await import('./player')).createPlayer(FILES, 'k');

beforeEach(() => {
  vi.resetModules(); FakeAudio.made = []; saved.clear();
  get = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal('fetch', get); vi.stubGlobal('AudioContext', FakeAudio);
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());

describe('tocador de sons', () => {
  it('toca um efeito, e baixa cada arquivo uma vez só', async () => {
    const p = await load();
    p.preload(['a']);
    await p.play('a'); await p.play('a');
    expect(get).toHaveBeenCalledTimes(1);
    expect(FakeAudio.made[0].sources).toHaveLength(2);
  });

  it('baixar antes não liga o áudio: isso só pode acontecer num toque', async () => {
    (await load()).preload();
    expect(get).toHaveBeenCalledTimes(3);
    expect(FakeAudio.made).toHaveLength(0);
  });

  it('desligado não baixa nem toca, e a escolha fica guardada', async () => {
    const p = await load();
    p.toggle();
    expect(saved.get('k')).toBe('0');
    const outro = await load();
    expect(outro.on).toBe(false);
    outro.preload(); await outro.play('a'); outro.music(['f1', 'f2'], 0.1, 24.1);
    await settle();
    expect(get).not.toHaveBeenCalled();
    // Ligou no meio: a música que estava pedida começa
    outro.toggle();
    await settle();
    expect(FakeAudio.made[0].sources).toHaveLength(2);
  });

  it('as camadas começam juntas, repetem no mesmo trecho e seguem o volume pedido', async () => {
    const p = await load();
    p.mix([0.8, 0]);
    p.music(['f1', 'f2'], 0.1, 24.1);
    await settle();
    const { sources, gains } = FakeAudio.made[0];
    expect(sources.map((s) => [s.loop, s.loopStart, s.loopEnd, ...s.start.mock.calls[0]])).toEqual([[true, 0.1, 24.1, 0.1, 0.1], [true, 0.1, 24.1, 0.1, 0.1]]);
    expect(gains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(0.8, 0, 0.4);
    p.mix([0.8, 0.85]);
    expect(gains[2].gain.setTargetAtTime).toHaveBeenLastCalledWith(0.85, 0, 1.4);
  });

  it('o som que a imagem segue diz quando vai ser ouvido, contando o atraso do fone', async () => {
    const p = await load();
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    await p.play('a');
    Object.assign(FakeAudio.made[0], { currentTime: 5, outputLatency: 0.2 });
    expect(await p.cue('a')).toBe(1450);
    expect(FakeAudio.made[0].sources[1].start).toHaveBeenCalledWith(5.25);
    // Desligado, sem arquivo ou demorando demais: começa quase na hora, sem som
    get.mockResolvedValueOnce({ ok: false });
    expect(await p.cue('f1')).toBe(1060);
    get.mockReturnValueOnce(new Promise(() => { /* nunca chega */ }));
    expect(await p.cue('f2', 0.01)).toBe(1060);
    p.toggle();
    expect(await p.cue('a')).toBe(1060);
    vi.restoreAllMocks();
  });

  it('vários sons com hora marcada saem do mesmo relógio, e quem liga no meio ouve do ponto certo', async () => {
    const p = await load();
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    await p.play('a');
    const mesa = FakeAudio.made[0];
    Object.assign(mesa, { currentTime: 5 });
    mesa.decodeAudioData = async () => ({ duration: 20 });
    const s = await p.score([{ name: 'f1', at: 0 }, { name: 'f2', at: 30 }]);
    expect(mesa.sources.slice(1).map((x) => x.start.mock.calls[0])).toEqual([[5.12, 0], [35.12, 0]]);
    expect(Math.round(s.zero)).toBe(1120);
    s.stop();
    expect(mesa.sources[1].stop).toHaveBeenCalled();
    // A cena já está no segundo 8: a música entra adiantada 8 segundos
    await p.score([{ name: 'f1', at: 0 }, { name: 'f2', at: 30 }], () => 8);
    expect(mesa.sources.slice(3).map((x) => x.start.mock.calls[0])).toEqual([[5, 8], [27, 0]]);
    // Desligado: a cena começa quase na hora, sem som
    p.toggle();
    expect((await p.score([{ name: 'f1', at: 0 }])).zero).toBe(1060);
    vi.restoreAllMocks();
  });

  it('sair da tela para tudo, inclusive a música que ainda estava baixando', async () => {
    const p = await load();
    p.music(['f1'], 0, 1);
    p.stop();
    await settle();
    expect(FakeAudio.made[0].sources).toHaveLength(0);
    p.music(['f1'], 0, 1);
    await settle();
    p.stop();
    expect(FakeAudio.made[0].sources[0].stop).toHaveBeenCalled();
    expect(FakeAudio.made[0].suspend).toHaveBeenCalled();
  });

  it('som que não baixou, ou que chegou tarde, fica mudo sem dar erro', async () => {
    const p = await load();
    get.mockRejectedValueOnce(new Error('sem internet'));
    await p.play('a');
    get.mockImplementationOnce(async () => { FakeAudio.made[0].currentTime += 2; return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; });
    await p.play('a');
    expect(FakeAudio.made[0].sources).toHaveLength(0);
    await p.play('a'); // agora já está baixado
    expect(FakeAudio.made[0].sources).toHaveLength(1);
  });

  it('sem Web Audio no aparelho, nada quebra', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const p = await load();
    await p.play('a'); p.music(['f1'], 0, 1); p.mix([1]); p.toggle(); p.toggle(); p.stop();
  });
});
