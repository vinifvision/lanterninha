// @vitest-environment jsdom
// Compartilhar: o Pôster nunca leva a review; no Ingresso e em Só a review dá para escrever e editar. Ao voltar, a prévia se refaz sozinha.
// Filmes, navegação e editor são os de verdade. O desenho da imagem é falso (o jsdom não tem canvas).
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OverlayLayer } from '../components/Overlay';
import { films } from '../lib/films';
import type { RatedFilm } from '../lib/types';
import { nav } from '../nav';
import { ReviewEditor } from './ReviewEditor';
import { ShareSheet } from './ShareSheet';

const m = vi.hoisted(() => ({ makeCard: vi.fn(), share: vi.fn() }));
vi.mock('../lib/api', () => ({ posterUrl: () => '' }));
vi.mock('../lib/share', () => ({ makeCard: m.makeCard, slotStyle: () => ({}), cardFileName: () => 'filme.jpg' }));

const filme = (extra: Partial<RatedFilm> = {}): RatedFilm => ({ id: 1, t: 'Bacurau', s: 4, c: false, ts: 1, ...extra });
const botao = (name: string) => screen.getByRole('button', { name });
const estilo = (name: string) => screen.getByRole('radio', { name }) as HTMLButtonElement;
const previa = () => (screen.getByRole('img', { name: /Prévia/ }) as HTMLImageElement).src;
const slot = () => screen.queryByRole('button', { name: /Escrever review/ });
const abrir = async () => {
  render(<OverlayLayer render={(o) => (o.k === 'share' ? <ShareSheet filmKey={o.key} /> : o.k === 'editor' ? <ReviewEditor filmKey={o.key} /> : null)} />);
  act(() => nav.open({ k: 'share', key: 'm1' }));
  await waitFor(() => expect((botao('Compartilhar imagem') as HTMLButtonElement).disabled).toBe(false));
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  nav.home();
  films.replaceAll([]);
  m.makeCard.mockImplementation((f: RatedFilm, style: string) => Promise.resolve(new Blob([`${style}|${f.note || ''}`])));
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
  Object.assign(navigator, { canShare: () => true, share: m.share.mockResolvedValue(undefined) });
});
afterEach(cleanup);

/** O conteúdo da imagem que foi mandada para o compartilhar do navegador. */
const enviada = async () => {
  fireEvent.click(botao('Compartilhar imagem'));
  await waitFor(() => expect(m.share).toHaveBeenCalled());
  const file = m.share.mock.lastCall![0].files[0] as File;
  return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsText(file); });
};

const escreverNoEditor = (value: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Sua review' }), { target: { value } });
  fireEvent.click(botao('Salvar'));
};
const nota = () => films.find({ id: 1, t: 'Bacurau' })?.note;

describe('Compartilhar sem review', () => {
  it('dá para escrever no Pôster e no Ingresso, e "Só a review" fica desligada', async () => {
    films.putRated(filme());
    await abrir();
    expect(slot()).toBeTruthy();
    expect(estilo('Só a review').disabled).toBe(true);
    fireEvent.click(estilo('Ingresso'));
    await waitFor(() => expect(slot()).toBeTruthy());
  });

  it('escrever pelo Ingresso grava no filme, e a prévia se refaz sozinha ao voltar', async () => {
    films.putRated(filme());
    await abrir();
    fireEvent.click(estilo('Ingresso'));
    await waitFor(() => expect(m.makeCard).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(previa()).toBe('blob:2'));
    fireEvent.click(slot()!);
    escreverNoEditor('Que filme');

    expect(nota()).toBe('Que filme');
    expect(screen.queryByRole('textbox')).toBeNull(); // voltou para o Compartilhar
    expect(slot()).toBeNull();
    expect(estilo('Só a review').disabled).toBe(false);
    await waitFor(() => expect(previa()).toBe('blob:3'));
    expect(await enviada()).toBe('ticket|Que filme');
  });

  it('cancelar o editor deixa tudo como estava', async () => {
    films.putRated(filme());
    await abrir();
    fireEvent.click(slot()!);
    fireEvent.click(botao('Cancelar'));
    expect(slot()).toBeTruthy();
    expect(m.makeCard).toHaveBeenCalledTimes(1);
  });
});

describe('Compartilhar com review', () => {
  it('no Pôster não há nada da review: nem botão, nem aviso de spoiler', async () => {
    films.putRated(filme({ note: 'Ele morre', sp: true }));
    await abrir();
    expect(slot()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar sua review' })).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('tocar no texto da prévia edita, e a prévia se refaz', async () => {
    films.putRated(filme({ note: 'Agora sin', n: 2, old: [{ s: 3, note: 'Da primeira vez' }] }));
    await abrir();
    fireEvent.click(estilo('Só a review'));
    await waitFor(() => expect(previa()).toBe('blob:2'));
    fireEvent.click(botao('Editar sua review'));
    escreverNoEditor('Agora sim');
    await waitFor(() => expect(previa()).toBe('blob:3'));
    expect(await enviada()).toBe('review|Agora sim');
  });

  it('com spoiler, avisa nos dois estilos que levam o texto', async () => {
    films.putRated(filme({ note: 'Ele morre', sp: true }));
    await abrir();
    fireEvent.click(estilo('Ingresso'));
    expect(screen.getByRole('note').textContent).toContain('Sua review tem spoiler');
    fireEvent.click(estilo('Só a review'));
    expect(screen.getByRole('note')).toBeTruthy();
  });

  it('voltar para um estilo já visto não gera de novo', async () => {
    films.putRated(filme({ note: 'Agora sim' }));
    await abrir();
    fireEvent.click(estilo('Só a review'));
    await waitFor(() => expect(previa()).toBe('blob:2'));
    fireEvent.click(estilo('Pôster'));
    expect(previa()).toBe('blob:1');
    expect(m.makeCard).toHaveBeenCalledTimes(2);
  });

  it('se a review some com "Só a review" escolhida, volta para o Pôster', async () => {
    films.putRated(filme({ note: 'Agora sim' }));
    await abrir();
    fireEvent.click(estilo('Só a review'));
    act(() => films.replaceAll([filme()]));
    expect(estilo('Pôster').getAttribute('aria-checked')).toBe('true');
    expect(estilo('Só a review').disabled).toBe(true);
  });
});

describe('Sair sem compartilhar depois de mexer na review', () => {
  const pergunta = () => screen.queryByRole('dialog', { name: /Guardar/ });
  const aberto = () => nav.state.overlays.some((o) => o.k === 'share');
  const escrever = (texto: string) => {
    fireEvent.click(screen.getByRole('button', { name: /Escrever review|Editar sua review/ }));
    escreverNoEditor(texto);
  };

  it('pergunta, e Descartar apaga a review nova', async () => {
    films.putRated(filme());
    await abrir();
    escrever('Só para a imagem');
    fireEvent.click(botao('Fechar'));
    expect(pergunta()).toBeTruthy();
    expect(aberto()).toBe(true);
    fireEvent.click(botao('Descartar'));
    expect(nota()).toBeUndefined();
    expect(aberto()).toBe(false);
  });

  it('Guardar sai e a review fica', async () => {
    films.putRated(filme());
    await abrir();
    escrever('Que filme');
    fireEvent.click(botao('Fechar'));
    fireEvent.click(botao('Guardar'));
    expect(nota()).toBe('Que filme');
    expect(aberto()).toBe(false);
  });

  it('numa review que já existia, Descartar volta o texto e o spoiler de antes', async () => {
    films.putRated(filme({ note: 'Antiga', sp: true }));
    await abrir();
    fireEvent.click(estilo('Ingresso'));
    await waitFor(() => expect(previa()).toBe('blob:2'));
    escrever('Nova');
    fireEvent.click(botao('Fechar'));
    fireEvent.click(botao('Descartar'));
    expect(films.find({ id: 1, t: 'Bacurau' })).toMatchObject({ note: 'Antiga', sp: true });
  });

  it('o voltar do celular também pergunta; voltar de novo só fecha a pergunta', async () => {
    films.putRated(filme());
    await abrir();
    escrever('Que filme');
    act(() => { nav.back(); });
    expect(pergunta()).toBeTruthy();
    act(() => { nav.back(); });
    expect(pergunta()).toBeNull();
    expect(aberto()).toBe(true);
  });

  it('com o editor aberto, o voltar é do editor, mesmo se a lista de filmes mudar por baixo', async () => {
    films.putRated(filme());
    await abrir();
    fireEvent.click(slot()!);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Pela metade' } });
    act(() => films.save());
    act(() => { nav.back(); });
    expect(screen.getByText('Descartar?')).toBeTruthy(); // o aviso do editor
    expect(pergunta()).toBeNull();
  });

  it('não pergunta se compartilhou, nem se não mexeu na review', async () => {
    films.putRated(filme());
    await abrir();
    escrever('Que filme');
    await enviada();
    await act(async () => {});
    fireEvent.click(botao('Fechar'));
    expect(aberto()).toBe(false);
    expect(nota()).toBe('Que filme');

    act(() => nav.open({ k: 'share', key: 'm1' }));
    fireEvent.click(botao('Fechar'));
    expect(aberto()).toBe(false);
  });

  it('desistir na tela de compartilhar do aparelho não conta: continua perguntando', async () => {
    films.putRated(filme());
    await abrir();
    escrever('Que filme');
    m.share.mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    await enviada();
    await act(async () => {});
    fireEvent.click(botao('Fechar'));
    expect(pergunta()).toBeTruthy();
  });
});
