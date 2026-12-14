// Onde você viu: as mesmas 3 opções ao avaliar (Review e detalhes) e no Editar do filme.
// Tocar de novo na opção marcada desmarca (não tem mais o "Não sei"). Não grava sozinha: avisa a tela pelo onChange.
import type { Session, SessionPatch } from '../lib/session';
import type { Where } from '../lib/types';
import { lastCinema } from './TicketEditor';
import { Chip, ChipRow } from './ui/Chip';

const WHERE: [Where, string][] = [['cine', 'Cinema'], ['casa', 'Em casa'], ['outro', 'Outro lugar']];

export function WherePicker({ value, onChange }: { value: Session; onChange: (patch: SessionPatch) => void }) {
  const pick = (w: Where) => {
    const next = value.w === w ? undefined : w;
    // Cinema: já começa com o último cinema usado, para o ingresso
    const c = next === 'cine' && !value.tk ? lastCinema() : '';
    onChange(c ? { w: next, tk: { cine: c } } : { w: next });
  };
  return (
    <ChipRow label="Onde você viu" kind="radiogroup">
      {WHERE.map(([w, label]) => (
        <Chip key={w} kind="radio" on={value.w === w} onClick={() => pick(w)}>{label}</Chip>
      ))}
    </ChipRow>
  );
}
