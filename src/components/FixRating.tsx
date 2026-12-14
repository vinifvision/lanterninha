// Corrigir a nota: uma folha por cima do Editar, só com as estrelas.
// Muda só a nota. Data, ingresso e review continuam; não passa de novo por Review e detalhes nem pela Nota pronta.
// O horário da avaliação (ts) não muda: o filme fica no mesmo lugar do diário e o anel dos amigos não acende.
// (A sincronização descobre o que mudou pelo conteúdo, não pelo horário, então a nota nova sobe normalmente.)
import { useState } from 'react';
import { films } from '../lib/films';
import { fmt, LABELS } from '../lib/format';
import type { RatedFilm } from '../lib/types';
import { OverlayPortal } from './Overlay';
import { StarPicker } from './StarPicker';
import { Button } from './ui/Button';

export function FixRating({ film, onClose }: { film: RatedFilm; onClose: () => void }) {
  const [value, setValue] = useState(film.s);
  const save = () => {
    if (value !== film.s) { film.s = value; films.save(); }
    onClose();
  };
  return (
    <OverlayPortal>
      <div className="fixwrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="fixsheet" role="dialog" aria-labelledby="fixt">
          <span className="fixgrab" aria-hidden="true" />
          <h2 id="fixt">Corrigir a nota</h2>
          <p className="fixsub">{film.t}, antes ★ {fmt(film.s)}</p>
          <div className="fixbig" aria-live="polite">
            <b>{fmt(value)}</b>
            <span>{LABELS[value]}</span>
          </div>
          <StarPicker value={value} onChange={setValue} />
          <p className="fixnote">A data, o ingresso e a review continuam como estão.</p>
          <Button block id="fixok" onClick={save}>Salvar nota</Button>
          <button type="button" className="fixno" id="fixno" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </OverlayPortal>
  );
}
