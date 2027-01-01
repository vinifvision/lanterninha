// @vitest-environment jsdom
// Avaliar sem perder nada: corrigir a nota, rever, cancelar e escrever a review.
// Usa a lista de filmes e o rascunho de verdade. Só internet, conta e navegação são falsas.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WherePicker } from '../components/WherePicker';
import { WhenRow } from '../components/WhenRow';
import { cloud } from '../lib/cloud';
import { drafts } from '../lib/draft';
import { saveSession } from '../lib/session';
import { films } from '../lib/films';
import { today } from '../lib/format';
import type { Film, RatedFilm } from '../lib/types';
import { FilmEdit } from '../overlays/FilmEdit';
import { ReviewEditor } from '../overlays/ReviewEditor';
import { Details } from './Details';
import { Quiz } from './Quiz';
import { Result } from './Result';

const m = vi.hoisted(() => ({ back: vi.fn(), replace: vi.fn(), close: vi.fn(), open: vi.fn(), voltar: null as (() => boolean) | null, voltarTela: null as (() => boolean) | null }));
vi.mock('../lib/api', () => ({ movieDetails: () => Promise.resolve({ director: '', release: '2019-08-29' }), posterUrl: () => '' }));
vi.mock('../lib/cloud', () => ({
  cloud: { accountData: () => ({}), setPaused: vi.fn(), syncTags: vi.fn(), dropInvites: vi.fn() },
  useCloud: () => ({ friends: { list: [] }, sent: {}, withMe: {} }),
}));
vi.mock('../lib/share', () => ({ preloadCard: vi.fn() }));
vi.mock('./RateHome', () => ({ clearRateDraft: vi.fn() }));
vi.mock('../lib/sfx', () => ({ sfx: { tick: vi.fn(), tap: vi.fn(), reelLand: vi.fn() } }));
vi.mock('../components/TicketEditor', () => ({ lastCinema: () => '', TicketEditor: () => null }));
vi.mock('../components/WatchedWith', () => ({ WatchedWith: () => null }));
vi.mock('../nav', () => ({
  nav: {
    setProgress: vi.fn(), setBackHandler: (fn: (() => boolean) | null) => { m.voltarTela = fn; }, back: m.back, replace: m.replace, close: m.close, open: m.open,
    setOverlayBackHandler: (fn: (() => boolean) | null) => { m.voltar = fn; },
  },
}));

const INFO = { id: 1, t: 'Bacurau' };
const antigo = (): RatedFilm => ({ ...INFO, s: 4, c: false, d: '2025-01-10', ts: 1, w: 'cine', tk: { cine: 'Cinema São Luiz' } });
const atual = () => films.find(INFO) as Film;
const botao = (name: string) => screen.getByRole('button', { name });
const darNota = () => fireEvent.keyDown(screen.getByRole('slider', { name: 'Sua nota' }), { key: 'ArrowRight' });
const detalhes = (replaced: Film | null = null) =>
  render(<Details info={INFO} filmKey="m1" base={4} classic={false} rewatch={null} replaced={replaced} answers={[]} />);
const escrever = (id: string, value: string) => fireEvent.change(document.getElementById(id)!, { target: { value } });

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); films.replaceAll([]); });
afterEach(cleanup);

describe('Avaliar de novo', () => {
  it('sem o Revi, só a nota muda: data e ingresso continuam', async () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(botao('Revi').getAttribute('aria-pressed')).toBe('false');
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual()).toMatchObject({ s: 0.5, d: '2025-01-10', w: 'cine', tk: { cine: 'Cinema São Luiz' } });
    expect(atual().n).toBeUndefined();
  });

  it('as estrelas não perguntam mais onde você viu', () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(screen.queryByRole('button', { name: /No cinema/ })).toBeNull();
    expect(botao('Revi')).toBeTruthy();
  });

  it('filme novo: sem chips nas estrelas e sem lugar marcado', async () => {
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(screen.queryByRole('group', { name: 'Sobre esta sessão' })).toBeNull();
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual().w).toBeUndefined();
  });

  it('com o Revi, conta outra sessão e não herda o lugar', async () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    fireEvent.click(botao('Revi'));
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual()).toMatchObject({ n: 2, p: 4 });
    expect(atual().w).toBeUndefined();
  });

  it('com o Revi, a sessão antiga fica guardada inteira e a review começa vazia', async () => {
    films.putRated({ ...antigo(), note: 'Primeira vez', sp: true });
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(screen.queryByText(/Da outra vez/)).toBeNull();
    fireEvent.click(botao('Revi'));
    expect(screen.getByText('Da outra vez: ★ 4, em janeiro de 2025')).toBeTruthy();
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual().note).toBeUndefined();
    expect(atual().old).toEqual([{ s: 4, ts: 1, d: '2025-01-10', w: 'cine', tk: { cine: 'Cinema São Luiz' }, note: 'Primeira vez', sp: true }]);
  });

  it('corrigir a nota de um filme já revisto não mexe nas sessões antigas', async () => {
    films.putRated({ ...antigo(), n: 2, p: 3, old: [{ s: 3, note: 'Primeira vez' }] });
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual()).toMatchObject({ s: 0.5, n: 2, p: 3, old: [{ s: 3, note: 'Primeira vez' }] });
  });

  it('desistir do Revi devolve o filme como era, e o texto novo não vai para a review antiga', () => {
    const velho = { ...antigo(), note: 'Primeira vez' };
    films.putRated({ ...INFO, s: 5, c: false, n: 2, p: 4, note: 'Segunda vez', old: [{ s: 4, note: 'Primeira vez' }] });
    render(<Quiz info={INFO} classic={false} rewatch={null} direct undo={{ replaced: velho }} />);
    fireEvent.click(botao('Cancelar e fechar'));
    expect(atual()).toEqual(velho);
    expect(drafts.get('m1')).toBeNull();
    expect(drafts.get('m1#1')?.note).toBe('Segunda vez');
  });
});

describe('Quando você viu, junto das estrelas', () => {
  const dia = () => screen.getByLabelText<HTMLInputElement>('Quando você viu');
  const salvar = async () => { darNota(); fireEvent.click(botao('Continuar')); await waitFor(() => expect(m.replace).toHaveBeenCalled()); };

  it('filme novo começa em hoje e aceita outro dia', async () => {
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(dia().value).toBe(today());
    fireEvent.change(dia(), { target: { value: '2025-11-06' } });
    await salvar();
    expect(atual().d).toBe('2025-11-06');
  });

  it('ligar o Revi começa em hoje; desligar volta para a data que o filme tinha', () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    expect(dia().value).toBe('2025-01-10');
    fireEvent.click(botao('Revi'));
    expect(dia().value).toBe(today());
    fireEvent.click(botao('Revi'));
    expect(dia().value).toBe('2025-01-10');
  });

  it('sessão antiga: a que acabou de registrar fica na tela, e no fim a mais nova volta a valer', async () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={films.all[0] as RatedFilm} />);
    fireEvent.change(dia(), { target: { value: '2020-05-02' } });
    await salvar();
    expect(atual()).toMatchObject({ s: 0.5, d: '2020-05-02' });
    films.settle();
    expect(atual()).toMatchObject({ s: 4, d: '2025-01-10', w: 'cine', p: 0.5, old: [{ s: 0.5, d: '2020-05-02' }] });
  });

  it('corrigir a nota de um filme sem data não inventa a de hoje', async () => {
    films.putRated({ ...INFO, s: 4, c: false });
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    await salvar();
    expect(atual().d).toBeUndefined();
  });

  it('Review e detalhes não pergunta a data de novo', () => {
    films.putRated(antigo());
    detalhes();
    expect(screen.queryByLabelText('Quando você viu')).toBeNull();
  });
});

describe('O X depois de a nota já estar salva', () => {
  it('tira o filme novo e guarda a review como rascunho', () => {
    films.putRated({ ...INFO, s: 3, c: false, note: 'Escrevi isso' });
    render(<Quiz info={INFO} classic={false} rewatch={null} direct undo={{ replaced: null }} />);
    fireEvent.click(botao('Cancelar e fechar'));
    expect(films.find(INFO)).toBeNull();
    expect(drafts.get('m1')?.note).toBe('Escrevi isso');
    expect(m.back).toHaveBeenCalled();
  });

  it('voltar faz o mesmo que o X: a nota não fica salva sem querer', () => {
    films.putRated({ ...INFO, s: 3, c: false });
    render(<Quiz info={INFO} classic={false} rewatch={null} direct undo={{ replaced: null }} />);
    let handled = false;
    act(() => { handled = m.voltarTela!(); });
    expect(handled).toBe(true);
    expect(films.find(INFO)).toBeNull();
    expect(m.back).toHaveBeenCalledTimes(1);
  });

  it('devolve a avaliação que existia antes', () => {
    const velho = antigo();
    films.putRated({ ...INFO, s: 1, c: false });
    render(<Quiz info={INFO} classic={false} rewatch={null} direct undo={{ replaced: velho }} />);
    fireEvent.click(botao('Cancelar e fechar'));
    expect(atual()).toBe(velho);
  });
});

describe('Review e detalhes', () => {
  it('sem o Pular, e o rascunho volta se o app fechar', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = detalhes();
    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    escrever('rv2', 'No meio da frase');
    tela.unmount();
    expect(atual().note).toBeUndefined();
    detalhes();
    expect((document.getElementById('rv2') as HTMLTextAreaElement).value).toBe('No meio da frase');
  });

  it('salvar grava a review e limpa o rascunho', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    detalhes();
    escrever('rv2', 'Pronto');
    fireEvent.click(botao('Continuar'));
    expect(atual().note).toBe('Pronto');
    expect(drafts.get('m1')).toBeNull();
  });
});

describe('Voltar do celular no editor de review', () => {
  it('avisa no primeiro toque e só descarta no segundo', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    render(<ReviewEditor filmKey="m1" />);
    escrever('rt', 'Texto novo');
    act(() => { m.voltar!(); });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(m.close).not.toHaveBeenCalled();
    act(() => { m.voltar!(); });
    expect(m.close).toHaveBeenCalledTimes(1);
    expect(drafts.get('m1')).toBeNull();
  });
});

describe('Um editor de review só', () => {
  const caixa = (id: string) => document.getElementById(id) as HTMLTextAreaElement;

  it('avaliar e editor usam a mesma caixa, sem botões de ideia', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = detalhes();
    expect(caixa('rv2').placeholder).toBe('Escreva o que achou do filme');
    tela.unmount();
    render(<ReviewEditor filmKey="m1" />);
    expect(caixa('rt').placeholder).toBe('Escreva o que achou do filme');
    expect(screen.queryByRole('button', { name: 'O que mais me marcou' })).toBeNull();
  });

  it('o rascunho escrito ao avaliar abre no editor, com o aviso', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = detalhes();
    expect(screen.queryByText('Rascunho guardado')).toBeNull();
    escrever('rv2', 'Comecei aqui');
    tela.unmount();
    render(<ReviewEditor filmKey="m1" />);
    expect(caixa('rt').value).toBe('Comecei aqui');
    expect(screen.getByText('Rascunho guardado')).toBeTruthy();
  });

  it('salvar no editor grava a review e o spoiler, e limpa o rascunho', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    render(<ReviewEditor filmKey="m1" />);
    expect(screen.queryByRole('switch')).toBeNull(); // sem texto, sem chave de spoiler
    escrever('rt', 'Final surpreendente');
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(botao('Salvar'));
    expect(atual()).toMatchObject({ note: 'Final surpreendente', sp: true });
    expect(drafts.get('m1')).toBeNull();
    expect(m.close).toHaveBeenCalledTimes(1);
  });
});

describe('Onde você viu', () => {
  const opcoes = () => screen.getAllByRole('radio').map((b) => b.textContent);
  const marcado = (name: string) => screen.getByRole('radio', { name }).getAttribute('aria-checked');

  it('avaliar e Editar mostram as mesmas 3 opções, sem o "Não sei"', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = detalhes();
    expect(opcoes()).toEqual(['Cinema', 'Em casa', 'Outro lugar']);
    tela.unmount();
    render(<FilmEdit filmKey="m1" />);
    expect(opcoes()).toEqual(['Cinema', 'Em casa', 'Outro lugar']);
  });

  it('tocar de novo desmarca', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    detalhes();
    fireEvent.click(screen.getByRole('radio', { name: 'Em casa' }));
    expect(atual().w).toBe('casa');
    expect(marcado('Em casa')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Em casa' }));
    expect(atual().w).toBeUndefined();
    expect(marcado('Em casa')).toBe('false');
  });

  it('o botão de seguir diz "Continuar", porque a nota já está salva', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    detalhes();
    expect(botao('Continuar')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salvar no diário' })).toBeNull();
  });
});

describe('Editar do filme: grava só no Pronto', () => {
  const abrir = () => render(<FilmEdit filmKey="m1" />);

  it('mudar o lugar e a review não grava nada até o Pronto', () => {
    films.putRated({ ...INFO, s: 4, c: false, note: 'Antes' });
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: 'Em casa' }));
    escrever('ferv', 'Depois');
    expect(atual()).toMatchObject({ note: 'Antes' });
    expect(atual().w).toBeUndefined();
    fireEvent.click(botao('Pronto'));
    expect(atual()).toMatchObject({ w: 'casa', note: 'Depois' });
    expect(cloud.syncTags).toHaveBeenCalled(); // os convites só saem no Pronto
    expect(drafts.get('m1')).toBeNull();
    expect(m.close).toHaveBeenCalledTimes(1);
  });

  it('Fechar com mudanças avisa e só descarta no segundo toque', () => {
    films.putRated({ ...INFO, s: 4, c: false, d: '2025-01-10' });
    abrir();
    fireEvent.click(botao('Não lembro a data'));
    fireEvent.click(botao('Fechar'));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(m.close).not.toHaveBeenCalled();
    fireEvent.click(botao('Descartar?'));
    expect(m.close).toHaveBeenCalledTimes(1);
    expect(atual().d).toBe('2025-01-10');
  });

  it('Fechar sem mudanças só fecha', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    abrir();
    fireEvent.click(botao('Fechar'));
    expect(m.close).toHaveBeenCalledTimes(1);
  });

  it('se o app fechar no meio, as mudanças voltam ao abrir de novo', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = abrir();
    fireEvent.click(screen.getByRole('radio', { name: 'Outro lugar' }));
    tela.unmount();
    expect(atual().w).toBeUndefined();
    abrir();
    expect(screen.getByRole('radio', { name: 'Outro lugar' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/foram guardadas/)).toBeTruthy();
  });

  it('pausa a sincronização enquanto está aberto', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const tela = abrir();
    expect(cloud.setPaused).toHaveBeenLastCalledWith(true);
    tela.unmount();
    expect(cloud.setPaused).toHaveBeenLastCalledWith(false);
  });
});

describe('Peças de editar só avisam, quem grava é a tela', () => {
  it('Onde você viu avisa a escolha sem gravar no filme', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    const onChange = vi.fn();
    render(<WherePicker value={atual()} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Em casa' }));
    expect(onChange).toHaveBeenCalledWith({ w: 'casa' });
    expect(atual().w).toBeUndefined();
  });

  it('a data avisa a mudança sem gravar no filme', () => {
    films.putRated({ ...INFO, s: 4, c: false, d: '2025-01-10' });
    const onChange = vi.fn();
    render(<WhenRow value={atual()} onChange={onChange} />);
    fireEvent.click(botao('Não lembro a data'));
    expect(onChange).toHaveBeenCalledWith({ d: undefined });
    expect(atual().d).toBe('2025-01-10');
  });

  it('saveSession grava e só confere os convites quando muda lugar ou ingresso', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    saveSession(atual(), { d: '2025-02-01' });
    expect(atual().d).toBe('2025-02-01');
    expect(cloud.syncTags).not.toHaveBeenCalled();
    saveSession(atual(), { w: 'cine', tk: { cine: 'Cinema São Luiz' } });
    expect(atual()).toMatchObject({ w: 'cine', tk: { cine: 'Cinema São Luiz' } });
    expect(cloud.syncTags).toHaveBeenCalledTimes(1);
  });
});

describe('Nota pronta', () => {
  const pronta = () => render(<Result info={INFO} filmKey="m1" base={4} classic={false} rewatch={null} replaced={null} answers={[]} />);

  it('mostra a sua review embaixo do ingresso, e tocar abre o editor', () => {
    films.putRated({ ...INFO, s: 4, c: false, note: 'Saí do cinema pensando nele' });
    pronta();
    expect(screen.getByText('Saí do cinema pensando nele')).toBeTruthy();
    fireEvent.click(botao('Editar sua review'));
    expect(m.open).toHaveBeenCalledWith({ k: 'editor', key: 'm1' });
  });

  it('sem review, mostra "Escrever review", que abre o mesmo editor', () => {
    films.putRated({ ...INFO, s: 4, c: false });
    pronta();
    fireEvent.click(screen.getByRole('button', { name: /Escrever review/ }));
    expect(m.open).toHaveBeenCalledWith({ k: 'editor', key: 'm1' });
  });
});

describe('Nota pronta de um filme revisto', () => {
  const pronta = (d: string) => {
    films.putRated({ ...INFO, s: 5, c: false, d, n: 2, p: 4, old: [{ s: 4, d: '2025-01-10' }] });
    render(<Result info={INFO} filmKey="m1" base={5} classic={false} rewatch={antigo()} replaced={antigo()} answers={[]} />);
  };
  it('reviu depois: compara com a outra vez', () => { pronta('2026-01-10'); expect(screen.getByText(/Cresceu na revisão/)).toBeTruthy(); });
  it('sessão mais antiga que a outra: não compara', () => { pronta('2020-01-10'); expect(screen.queryByText(/na revisão/)).toBeNull(); });
});

describe('Editar uma sessão antiga', () => {
  const revisto = (): RatedFilm => ({ ...INFO, s: 5, c: false, d: '2026-12-20', note: 'Segunda', n: 2, p: 4, old: [{ s: 4, d: '2024-03-14', w: 'cine', note: 'Primeira' }] });

  it('mostra e grava só aquela vez', () => {
    films.putRated(revisto());
    render(<FilmEdit filmKey="m1" no={0} />);
    expect(screen.getByText('Primeira vez, em março de 2024')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Vi de novo/ })).toBeNull();
    escrever('ferv', 'Primeira, revisada');
    fireEvent.click(screen.getByRole('radio', { name: 'Em casa' }));
    fireEvent.click(botao('Pronto'));
    expect(atual()).toMatchObject({ s: 5, note: 'Segunda', d: '2026-12-20' });
    expect(atual().w).toBeUndefined();
    expect(atual().old).toEqual([expect.objectContaining({ s: 4, d: '2024-03-14', w: 'casa', note: 'Primeira, revisada' })]);
  });

  it('data mais nova que a da última: no Pronto, ela passa a valer', () => {
    films.putRated(revisto());
    render(<FilmEdit filmKey="m1" no={0} />);
    fireEvent.change(screen.getByLabelText('Quando você viu'), { target: { value: '2026-12-21' } });
    expect(atual().s).toBe(5);
    fireEvent.click(botao('Pronto'));
    expect(atual()).toMatchObject({ s: 4, d: '2026-12-21', note: 'Primeira', old: [{ s: 5, d: '2026-12-20', note: 'Segunda' }] });
  });

  it('corrige a nota só daquela vez', () => {
    films.putRated(revisto());
    render(<FilmEdit filmKey="m1" no={0} />);
    fireEvent.click(screen.getByRole('button', { name: /Mudar nota/ }));
    darNota();
    fireEvent.click(botao('Salvar nota'));
    expect(atual().s).toBe(5);
    expect(atual().old?.[0].s).toBe(4.5);
  });

  it('apagar pede dois toques e a outra continua', () => {
    films.putRated(revisto());
    render(<FilmEdit filmKey="m1" no={0} />);
    fireEvent.click(screen.getByRole('button', { name: /Apagar esta sessão/ }));
    expect(atual().old).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Apagar mesmo/ }));
    expect(atual()).toMatchObject({ s: 5, note: 'Segunda' });
    expect(atual().old).toBeUndefined();
    expect(m.close).toHaveBeenCalled();
  });

  it('só há um Apagar por vez: a sessão ou, na única, o filme', () => {
    films.putRated(revisto());
    const tela = render(<FilmEdit filmKey="m1" />);
    expect(screen.getAllByRole('button', { name: /^Apagar/ }).map((b) => b.textContent)).toEqual(['Apagar esta sessão']);
    tela.unmount();
    films.replaceAll([antigo()]);
    render(<FilmEdit filmKey="m1" />);
    expect(screen.getAllByRole('button', { name: /^Apagar/ }).map((b) => b.textContent)).toEqual(['Apagar dos meus filmes']);
  });

  it('quem viu uma vez só não vê nada de sessão', () => {
    films.putRated(antigo());
    render(<FilmEdit filmKey="m1" />);
    expect(screen.queryByText(/Primeira vez/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Apagar esta sessão/ })).toBeNull();
  });
});

describe('Corrigir só a nota', () => {
  const comTudo = (): RatedFilm => ({ ...INFO, s: 4, c: false, d: '2025-01-10', ts: 123, w: 'cine', tk: { cine: 'Cinema São Luiz' }, note: 'Gostei' });
  const abrirFolha = () => {
    render(<FilmEdit filmKey="m1" />);
    fireEvent.click(screen.getByRole('button', { name: /Mudar nota/ }));
    return screen.getByRole('dialog', { name: 'Corrigir a nota' });
  };

  it('salva só a nota: data, ingresso, review e horário continuam', () => {
    films.putRated(comTudo());
    abrirFolha();
    darNota(); // 4 → 4,5
    fireEvent.click(botao('Salvar nota'));
    expect(atual()).toMatchObject({ s: 4.5, d: '2025-01-10', ts: 123, w: 'cine', tk: { cine: 'Cinema São Luiz' }, note: 'Gostei' });
    expect(m.replace).not.toHaveBeenCalled(); // não passa por detalhes nem pela Nota pronta
    expect(m.close).not.toHaveBeenCalled(); // o Editar continua aberto
    expect(screen.queryByRole('dialog', { name: 'Corrigir a nota' })).toBeNull();
  });

  it('Cancelar não muda nada', () => {
    films.putRated(comTudo());
    abrirFolha();
    darNota();
    fireEvent.click(botao('Cancelar'));
    expect(atual().s).toBe(4);
  });

  it('o voltar do celular fecha só a folha', () => {
    films.putRated(comTudo());
    abrirFolha();
    act(() => { m.voltar!(); });
    expect(screen.queryByRole('dialog', { name: 'Corrigir a nota' })).toBeNull();
    expect(m.close).not.toHaveBeenCalled();
  });
});

describe('O que acende o anel dos amigos', () => {
  const editor = (texto: string) => {
    render(<ReviewEditor filmKey="m1" />);
    escrever('rt', texto);
    fireEvent.click(botao('Salvar'));
    cleanup();
  };

  it('corrigir a nota pelas estrelas ou pelas perguntas não muda a hora da avaliação', async () => {
    films.putRated({ ...antigo(), note: 'Oi', nts: 5 });
    render(<Quiz info={INFO} classic={false} rewatch={null} />);
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual()).toMatchObject({ s: 0.5, ts: 1, nts: 5 });
  });

  it('rever é uma novidade: a hora é a de agora', async () => {
    films.putRated(antigo());
    render(<Quiz info={INFO} classic={false} rewatch={antigo()} />);
    darNota();
    fireEvent.click(botao('Continuar'));
    await waitFor(() => expect(m.replace).toHaveBeenCalled());
    expect(atual().ts).toBeGreaterThan(1);
  });

  it('escrever a review depois guarda a hora; editar o texto não muda; apagar tira', () => {
    films.putRated(antigo());
    editor('Gostei muito');
    const hora = atual().nts!;
    expect(hora).toBeGreaterThan(1);
    expect(atual().ts).toBe(1);
    atual().nts = 7;
    editor('Gostei demais');
    expect(atual()).toMatchObject({ note: 'Gostei demais', nts: 7 });
    editor('');
    expect(atual().nts).toBeUndefined();
  });
});
