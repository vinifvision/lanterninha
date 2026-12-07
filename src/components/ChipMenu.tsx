// Chip que abre um menu de opções com a cara do app (no lugar do <select> do sistema).
// Use dentro de uma ChipRow. O menu é desenhado fora da fileira (portal), porque ela corta o que passa da borda.
// Abre logo abaixo do chip, sem sair da tela; fecha ao escolher, ao tocar fora, ao deslizar a fileira ou com Esc.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { scroller } from '../nav';

/** Distância mínima entre o menu e a borda do app. */
const EDGE = 12;
/** Onde o menu é desenhado: a área do app, que rola junto com a tela. */
const host = () => scroller()?.querySelector<HTMLElement>('.app') ?? document.body;

export type ChipOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string; // nome para leitores de tela, ex.: "Ano"
  value: T;
  options: ChipOption<T>[];
  onChange: (v: T) => void;
  /** Texto do chip quando a primeira opção ("todas") está escolhida, ex.: "Nota" no lugar de "Todas as notas" */
  chip?: string;
};

export function ChipMenu<T extends string>({ label, value, options, onChange, chip }: Props<T>) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });

  // Antes de desenhar: põe o menu embaixo do chip, sem passar das bordas do app
  useLayoutEffect(() => {
    if (!open || !box.current || !menu.current) return;
    const app = host().getBoundingClientRect();
    const chipBox = box.current.getBoundingClientRect();
    const max = app.width - menu.current.offsetWidth - EDGE;
    setPos({ left: Math.max(EDGE, Math.min(chipBox.left - app.left, max)), top: chipBox.bottom - app.top + 8 });
    // O menu fica fora da fileira: o foco vai para ele, para quem usa teclado ou leitor de tela
    menu.current.querySelector<HTMLElement>('[aria-selected="true"] button')?.focus({ preventScroll: true });
  }, [open]);
  const current = options.find((o) => o.value === value) ?? options[0];
  const first = current === options[0];
  const text = chip && first ? chip : current?.label;

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !menu.current?.contains(t)) setOpen(false);
    };
    const close = () => setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      box.current?.querySelector('button')?.focus({ preventScroll: true });
    };
    const row = box.current?.parentElement;
    row?.addEventListener('scroll', close);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      row?.removeEventListener('scroll', close);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (v: T) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div className="v2cm" ref={box}>
      <button
        type="button"
        className={`ui-chip v2sel${first ? '' : ' on'}${open ? ' open' : ''}`}
        aria-label={`${label}: ${current?.label ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {text}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && createPortal(
        <ul ref={menu} className="v2cmlist v2cmsel" style={pos} role="listbox" aria-label={label} data-no-pull>
          <li className="v2cmhead" role="presentation" aria-hidden="true">{label}</li>
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={on} style={{ animationDelay: `${i * 25}ms` }}>
                <button type="button" className={on ? 'on' : ''} onClick={() => pick(o.value)}>
                  <span>{o.label}</span>
                  {on && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                </button>
              </li>
            );
          })}
        </ul>,
        host(),
      )}
    </div>
  );
}
